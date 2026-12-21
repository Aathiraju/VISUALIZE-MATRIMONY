from app.config import get_settings
from app.enums import Gender


def pick_voice(gender: Gender) -> str:
    s = get_settings()
    return s.sarvam_speaker_male if gender == Gender.MALE else s.sarvam_speaker_female
