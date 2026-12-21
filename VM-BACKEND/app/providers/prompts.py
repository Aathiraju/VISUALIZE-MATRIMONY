from app.enums import SCENE_MOODS, SCENE_SETTINGS

SYSTEM_PROMPT = """You write short, warm personal introduction videos for a Tamil matchmaking platform.

Rules:
- Use ONLY facts the person provided. Never invent jobs, places, family details, achievements or hobbies.
- Write in first person, as if the person is introducing themselves to a possible life partner.
- Sound like normal everyday spoken Tamil, the way people talk to a friend: simple, relaxed, natural.
  Avoid formal/literary Tamil, poetry, exaggeration and filmy dialogue.
- Keep it respectful and positive. No compatibility claims, no promises.
- Each scene's narration is 30 to 40 words (about 15 to 20 seconds when spoken at a normal pace).
  Use short sentences and normal punctuation so the voice pauses naturally.
- Never mention phone numbers, email, address or any contact details."""

LANGUAGE_RULES = {
    "ta": "Write the narration in Tamil script only (pure everyday Tamil).",
    "ta-en": (
        "Write the narration in Tanglish: everyday Tamil in Tamil script, mixing in common English "
        "words the way people naturally speak. Keep the English words in English letters, "
        "for example: 'நான் weekends-ல cricket விளையாடுவேன்.'"
    ),
}


def _feedback(feedback: str | None) -> str:
    return f"\n\nIMPORTANT - length correction: {feedback}" if feedback else ""


def _v(value) -> str:
    return value if value else "not given"


def _author_note(profile_for: str | None) -> str:
    if profile_for and profile_for.lower() != "myself":
        return (f"Note: a family member or friend filled in this profile (profile created for: {profile_for}). "
                "Still narrate in first person, as the person themselves.")
    return ""


def intro_user_prompt(profile: dict, scene_count: int, feedback: str | None = None) -> str:
    language = LANGUAGE_RULES[profile["narration_language"]]
    return f"""Create a {scene_count}-scene introduction video script for this person.

Profile (the ONLY facts you may use; "not given" means do not mention it):
- Name: {profile['name']}
- Gender: {profile['gender']}
- Age: {profile['age']}
- Occupation: {_v(profile.get('occupation'))}
- Education: {_v(profile.get('education'))}
- Lives in: {_v(profile.get('city'))}{', ' + profile['state'] if profile.get('state') else ''}
- Home town: {_v(profile.get('home_city'))}
- Food habits: {_v(profile.get('eating_habits'))}
- About me: {profile['about_me']}
- Daily routine: {profile['daily_routine']}
- Hobbies: {', '.join(profile['hobbies']) or 'not given'}
- Personality: {', '.join(profile['personality']) or 'not given'}
- What I look for in a partner: {profile['partner_expectations']}
{_author_note(profile.get('profile_for'))}
Scene plan:
1. Who I am and my daily life.
2. My hobbies, interests and personality.
3. What I hope for in a life partner, ending warmly.
(If {scene_count} is not 3, spread these topics across the scenes.)

{language}

For each scene also give:
- caption: a short English on-screen title, at most 6 words.
- visual_prompt: one English sentence describing a cinematic shot of a FICTIONAL character
  (not a real person) for a future AI video model. No text or logos in the shot.
- setting: one of {SCENE_SETTINGS}
- mood: one of {SCENE_MOODS}

Also give a short English title for the whole video.{_feedback(feedback)}"""


SCRIPT_JSON_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": ["title", "scenes"],
    "properties": {
        "title": {"type": "string"},
        "scenes": {
            "type": "array",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "required": ["narration", "caption", "visual_prompt", "setting", "mood"],
                "properties": {
                    "narration": {"type": "string"},
                    "caption": {"type": "string"},
                    "visual_prompt": {"type": "string"},
                    "setting": {"type": "string", "enum": SCENE_SETTINGS},
                    "mood": {"type": "string", "enum": SCENE_MOODS},
                },
            },
        },
    },
}
