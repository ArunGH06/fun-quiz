from dataclasses import dataclass, field


@dataclass(frozen=True)
class OptionData:
    text: str
    is_correct: bool


@dataclass(frozen=True)
class QuestionData:
    text: str
    options: list[OptionData]
    time_limit_s: int
    points_max: int

    @property
    def time_limit_ms(self) -> int:
        return self.time_limit_s * 1000


@dataclass(frozen=True)
class QuizData:
    title: str
    questions: list[QuestionData]


@dataclass(frozen=True)
class PlayerAnswer:
    question_index: int
    option_index: int
    response_ms: int
    is_correct: bool
    points_awarded: int


@dataclass
class Player:
    player_id: str
    name: str
    avatar_config: dict
    rejoin_token: str
    connected: bool = True
    joined_before_index: int = 0
    total_score: int = 0
    cumulative_response_ms: int = 0
    streak: int = 0
    answers: dict[int, PlayerAnswer] = field(default_factory=dict)
