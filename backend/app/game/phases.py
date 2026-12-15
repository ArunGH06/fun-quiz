from enum import Enum


class GamePhase(str, Enum):
    LOBBY = "lobby"
    QUESTION_ACTIVE = "question_active"
    QUESTION_REVEAL = "question_reveal"
    LEADERBOARD = "leaderboard"
    FINAL_PODIUM = "final_podium"
    ENDED = "ended"
