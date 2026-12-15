from app.game.scoring import compute_points


def test_wrong_answer_scores_zero():
    assert compute_points(False, 0, 10_000, 1000) == 0


def test_instant_correct_scores_full_points():
    assert compute_points(True, 0, 10_000, 1000) == 1000


def test_deadline_correct_scores_half():
    assert compute_points(True, 10_000, 10_000, 1000) == 500


def test_midpoint_correct_scores_three_quarters():
    assert compute_points(True, 5_000, 10_000, 1000) == 750


def test_response_beyond_limit_is_clamped_to_half():
    # Should never happen (late answers are rejected), but must not go negative.
    assert compute_points(True, 20_000, 10_000, 1000) == 500


def test_negative_response_is_clamped_to_full():
    assert compute_points(True, -50, 10_000, 1000) == 1000
