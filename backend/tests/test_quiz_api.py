import pytest
from sqlalchemy import func, select

from app.models import Option, Question, Quiz


def _quiz_payload(title="Movies"):
    return {
        "title": title,
        "description": "trivia",
        "questions": [
            {
                "text": "Best picture 1994?",
                "options": [
                    {"text": "Forrest Gump", "is_correct": True},
                    {"text": "Pulp Fiction", "is_correct": False},
                    {"text": "The Lion King", "is_correct": False},
                    {"text": "Speed", "is_correct": False},
                ],
            }
        ],
    }


def _question(text, correct="A"):
    """Build one valid question (exactly 4 options, exactly 1 correct)."""
    return {
        "text": text,
        "options": [
            {"text": f"{text} - {label}", "is_correct": label == correct}
            for label in ("A", "B", "C", "D")
        ],
    }


async def _count(session, model):
    return await session.scalar(select(func.count()).select_from(model))


async def test_create_and_get_quiz(client):
    resp = await client.post("/api/quizzes", json=_quiz_payload())
    assert resp.status_code == 201
    created = resp.json()
    assert created["title"] == "Movies"
    assert created["questions"][0]["options"][0]["order_index"] == 0

    got = await client.get(f"/api/quizzes/{created['id']}")
    assert got.status_code == 200
    assert got.json()["questions"][0]["text"] == "Best picture 1994?"


async def test_create_rejects_bad_option_count(client):
    bad = _quiz_payload()
    bad["questions"][0]["options"].pop()  # only 3
    resp = await client.post("/api/quizzes", json=bad)
    assert resp.status_code == 422


async def test_list_returns_summaries(client):
    await client.post("/api/quizzes", json=_quiz_payload("A"))
    await client.post("/api/quizzes", json=_quiz_payload("B"))
    resp = await client.get("/api/quizzes")
    assert resp.status_code == 200
    body = resp.json()
    titles = {q["title"] for q in body}
    assert {"A", "B"} <= titles
    assert all("question_count" in q for q in body)


async def test_update_replaces_questions(client, session):
    created = (await client.post("/api/quizzes", json=_quiz_payload())).json()
    updated_payload = _quiz_payload("Movies v2")
    updated_payload["questions"][0]["text"] = "Changed?"
    resp = await client.put(f"/api/quizzes/{created['id']}", json=updated_payload)
    assert resp.status_code == 200
    assert resp.json()["title"] == "Movies v2"
    assert resp.json()["questions"][0]["text"] == "Changed?"

    # Exact persisted row counts: no duplicate quiz, no orphaned rows from
    # the old version. 1 quiz / 1 question / 4 options.
    assert await _count(session, Quiz) == 1
    assert await _count(session, Question) == 1
    assert await _count(session, Option) == 4
    # The old question text is gone; only the replacement remains.
    texts = (await session.scalars(select(Question.text))).all()
    assert texts == ["Changed?"]


async def test_update_replaces_multiple_questions(client, session):
    payload = _quiz_payload("Trivia")
    payload["questions"] = [_question("Old Q1"), _question("Old Q2")]
    created = (await client.post("/api/quizzes", json=payload)).json()
    assert len(created["questions"]) == 2

    replacement = _quiz_payload("Trivia")
    replacement["questions"] = [_question("New Q1"), _question("New Q2")]
    resp = await client.put(f"/api/quizzes/{created['id']}", json=replacement)
    assert resp.status_code == 200

    # Exact counts: 1 quiz, 2 questions, 8 options (4 per question). No
    # duplicates and no orphans left over from the 2 old questions.
    assert await _count(session, Quiz) == 1
    assert await _count(session, Question) == 2
    assert await _count(session, Option) == 8

    texts = set((await session.scalars(select(Question.text))).all())
    assert texts == {"New Q1", "New Q2"}
    assert "Old Q1" not in texts and "Old Q2" not in texts


async def test_delete_quiz(client):
    created = (await client.post("/api/quizzes", json=_quiz_payload())).json()
    resp = await client.delete(f"/api/quizzes/{created['id']}")
    assert resp.status_code == 204
    assert (await client.get(f"/api/quizzes/{created['id']}")).status_code == 404


async def test_get_missing_quiz_404(client):
    assert (await client.get("/api/quizzes/999999")).status_code == 404


@pytest.mark.parametrize(
    "change",
    [
        {"title": "x" * 201},
        {"title": "   "},
        {"title": "a\x00b"},
        {"description": "x" * 1001},
        {"default_time_limit_s": -5},
        {"default_time_limit_s": 0},
        {"default_points_max": -1},
        {"default_points_max": 10**12},
    ],
)
async def test_create_rejects_values_the_database_or_game_cannot_handle(client, change):
    resp = await client.post("/api/quizzes", json=_quiz_payload() | change)
    assert resp.status_code == 422
