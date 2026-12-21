import uuid
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.enums import Gender, JobStatus, JobType, NarrationLanguage, SceneStatus

MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]


def _to_list(v):
    """Accept a list or a comma/newline separated string from a text box."""
    if v is None:
        return []
    if isinstance(v, str):
        v = v.replace("\n", ",").split(",")
    return [s.strip() for s in v if s and str(s).strip()]


class ProfileCreate(BaseModel):
    """Exactly what the Next.js onboarding sends: register/1 + register/2 (readable copies) + /about.

    Values are the visible dropdown texts (e.g. city="Chennai"), as stored in
    sessionStorage under jodii:p1:readable and jodii:p2:readable.
    """

    model_config = ConfigDict(extra="ignore")

    # --- register/1 ---
    profile_for: str | None = None                  # Myself / Son / Daughter / ...
    name: str = Field(min_length=1, max_length=60)
    gender: Gender                                  # accepts 1/0, "Male"/"Female"
    marital_status: str | None = None
    num_children: str | None = None
    dob_date: int = Field(ge=1, le=31)
    dob_month: int = Field(ge=1, le=12)             # accepts 1-12 or "Jan"/"January"
    dob_year: int = Field(ge=1900)
    height: str | None = None
    mother_tongue: str | None = None
    religion: str | None = None                     # stored, never sent to the AI
    caste: str | None = None                        # stored, never sent to the AI
    sub_caste: str | None = None                    # stored, never sent to the AI
    gothram: str | None = None                      # stored, never sent to the AI

    # --- register/2 ---
    education: str | None = None
    occupation: str | None = None
    monthly_income: str | None = None               # stored, never sent to the AI
    country: str | None = None
    state: str | None = None
    city: str | None = None
    eating_habits: str | None = None
    home_same_as_current: str | None = None
    home_state: str | None = None
    home_city: str | None = None

    # --- /about (new screen): what makes the story ---
    about_me: str = Field(min_length=20, max_length=2000)
    daily_routine: str = Field(min_length=10, max_length=2000)
    hobbies: list[str] = Field(min_length=1, max_length=15)
    personality: list[str] = Field(default_factory=list, max_length=10)
    partner_expectations: str = Field(min_length=10, max_length=2000)
    narration_language: NarrationLanguage = NarrationLanguage.TANGLISH

    @field_validator("gender", mode="before")
    @classmethod
    def _gender(cls, v):
        s = str(v).strip().lower()
        if s in ("1", "male", "m"):
            return Gender.MALE
        if s in ("0", "female", "f"):
            return Gender.FEMALE
        return v

    @field_validator("dob_month", mode="before")
    @classmethod
    def _month(cls, v):
        s = str(v).strip().lower()
        if s[:3] in MONTHS:
            return MONTHS.index(s[:3]) + 1
        return v

    @field_validator("hobbies", "personality", mode="before")
    @classmethod
    def _lists(cls, v):
        return _to_list(v)

    @field_validator("*", mode="before")
    @classmethod
    def _blank_to_none(cls, v):
        return None if isinstance(v, str) and not v.strip() else v

    @model_validator(mode="after")
    def _adult(self):
        try:
            dob = date(self.dob_year, self.dob_month, self.dob_date)
        except ValueError:
            raise ValueError("Invalid date of birth")
        if age_on(dob, date.today()) < 18:
            raise ValueError("Must be at least 18 years old")
        return self

    @property
    def dob(self) -> date:
        return date(self.dob_year, self.dob_month, self.dob_date)


def age_on(dob: date, today: date) -> int:
    return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))


class ProfileRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    gender: Gender
    dob: date
    age: int
    details: dict
    about_me: str
    daily_routine: str
    hobbies: list[str]
    personality: list[str]
    partner_expectations: str
    narration_language: NarrationLanguage
    created_at: datetime
    updated_at: datetime


class JobCreateResponse(BaseModel):
    job_id: uuid.UUID
    status: JobStatus
    watch_url: str


class ProfileWithJob(BaseModel):
    """Response of the one-shot onboarding submit: profile saved + intro video started."""

    profile: ProfileRead
    job: JobCreateResponse


class SceneRead(BaseModel):
    index: int
    status: SceneStatus
    caption: str
    narration_text: str
    visual_prompt: str
    setting: str
    mood: str
    audio_url: str | None
    audio_duration_s: float | None
    start_s: float | None          # where this scene starts inside full_audio_url
    error: str | None


class JobRead(BaseModel):
    job_id: uuid.UUID
    type: JobType
    status: JobStatus
    progress_pct: int
    title: str | None
    display_name: str
    llm_provider: str
    tts_provider: str
    voice: str | None
    total_duration_s: float | None
    full_audio_url: str | None     # all scenes joined; the player plays this one file
    scenes: list[SceneRead]
    error: str | None
