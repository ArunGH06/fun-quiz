def compute_points(
    is_correct: bool, response_ms: int, time_limit_ms: int, points_max: int
) -> int:
    """Speed-based scoring.

    Correct answers earn from full `points_max` (instant) down to half
    (at the deadline). Wrong answers earn nothing. The response fraction is
    clamped to [0, 1] so out-of-range inputs can never produce negative or
    above-max scores.
    """
    if not is_correct:
        return 0
    if time_limit_ms <= 0:
        return points_max
    fraction = response_ms / time_limit_ms
    fraction = min(1.0, max(0.0, fraction))
    return round(points_max * (1 - 0.5 * fraction))
