from enum import Enum


class Gender(str, Enum):
    MALE = "male"
    FEMALE = "female"
    OTHER = "other"


class NarrationLanguage(str, Enum):
    TAMIL = "ta"
    TANGLISH = "ta-en"


class JobType(str, Enum):
    INDIVIDUAL_INTRO = "individual_intro"
    COUPLE_STORY = "couple_story"


class JobStatus(str, Enum):
    QUEUED = "queued"
    SCRIPTING = "scripting"
    VOICING = "voicing"
    SUCCEEDED = "succeeded"
    FAILED = "failed"


class SceneStatus(str, Enum):
    PENDING = "pending"
    AUDIO_READY = "audio_ready"
    FAILED = "failed"


# Used by the HTML player to pick the animation for each scene.
SCENE_SETTINGS = [
    "morning", "home", "work", "kitchen", "music", "travel", "nature",
    "sports", "reading", "art", "city", "evening", "family", "celebration",
]
SCENE_MOODS = ["calm", "joyful", "warm", "energetic", "dreamy"]
