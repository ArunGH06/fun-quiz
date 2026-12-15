from app.models import Game, GameAnswer, GamePlayer, Quiz


async def test_game_result_models_persist_and_cascade(session):
    quiz = Quiz(title="Q")
    session.add(quiz)
    await session.commit()

    game = Game(quiz_id=quiz.id, pin="4827", status="ended")
    player = GamePlayer(name="Ann", avatar_config={"top": "hat"}, final_score=1500, final_rank=1)
    player.answers = [
        GameAnswer(
            question_index=0, option_index=1, is_correct=True, response_ms=800, points_awarded=1500
        )
    ]
    game.players = [player]
    session.add(game)
    await session.commit()

    fetched = await session.get(Game, game.id)
    assert fetched.pin == "4827"

    await session.delete(fetched)
    await session.commit()
    from sqlalchemy import func, select

    assert await session.scalar(select(func.count()).select_from(GamePlayer)) == 0
    assert await session.scalar(select(func.count()).select_from(GameAnswer)) == 0


from sqlalchemy import func, select


async def test_persist_results_writes_players_and_answers(session):
    from app.game import GameManager, OptionData, QuestionData, QuizData
    from app.live.results import persist_results

    quiz = QuizData(
        title="T",
        questions=[
            QuestionData(
                text="Q0",
                options=[OptionData(f"o{j}", j == 1) for j in range(4)],
                time_limit_s=10,
                points_max=1000,
            )
        ],
    )

    class Clock:
        t = 100.0

        def __call__(self):
            return self.t

    clock = Clock()
    mgr = GameManager(clock=clock)
    g = mgr.create_game(quiz)
    p = g.add_player("Ann", {"top": "hat"})
    g.start()
    g.submit_answer(p.player_id, 1)  # correct
    g.reveal()
    g.to_leaderboard()
    g.next()  # -> final

    from app.models import Game as GameRow, GamePlayer, GameAnswer

    new_id = await persist_results(session, g, quiz_id=None)
    assert isinstance(new_id, int)
    assert await session.scalar(select(func.count()).select_from(GameRow)) == 1
    gp = (await session.scalars(select(GamePlayer))).one()
    assert gp.name == "Ann"
    assert gp.final_rank == 1
    assert gp.final_score == 1000
    ga = (await session.scalars(select(GameAnswer))).one()
    assert ga.is_correct is True and ga.points_awarded == 1000 and ga.question_index == 0
