import uuid
from datetime import date, datetime, timezone

from sqlalchemy import JSON, Date, DateTime, Enum, Float, ForeignKey, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base
from app.enums import Gender, JobStatus, JobType, NarrationLanguage, SceneStatus


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _enum(cls):
    return Enum(cls, values_callable=lambda e: [m.value for m in e], native_enum=False, length=32)


class Profile(Base):
    __tablename__ = "profiles"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(60))
    gender: Mapped[Gender] = mapped_column(_enum(Gender))
    dob: Mapped[date] = mapped_column(Date)
    # Everything else from register/1 and register/2 (readable text values).
    details: Mapped[dict] = mapped_column(JSON, default=dict)
    # From the /about screen: the material for the story.
    about_me: Mapped[str] = mapped_column(Text)
    daily_routine: Mapped[str] = mapped_column(Text)
    hobbies: Mapped[list[str]] = mapped_column(JSON, default=list)
    personality: Mapped[list[str]] = mapped_column(JSON, default=list)
    partner_expectations: Mapped[str] = mapped_column(Text)
    narration_language: Mapped[NarrationLanguage] = mapped_column(_enum(NarrationLanguage))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    jobs: Mapped[list["Job"]] = relationship(back_populates="profile", cascade="all, delete-orphan")

    @property
    def age(self) -> int:
        today = date.today()
        return today.year - self.dob.year - ((today.month, today.day) < (self.dob.month, self.dob.day))


class Job(Base):
    __tablename__ = "jobs"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    type: Mapped[JobType] = mapped_column(_enum(JobType))
    status: Mapped[JobStatus] = mapped_column(_enum(JobStatus), default=JobStatus.QUEUED)
    profile_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"))
    title: Mapped[str | None] = mapped_column(String(200))
    llm_provider: Mapped[str] = mapped_column(String(32))
    tts_provider: Mapped[str] = mapped_column(String(32))
    voice: Mapped[str | None] = mapped_column(String(64))
    error: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    profile: Mapped[Profile] = relationship(back_populates="jobs")
    scenes: Mapped[list["Scene"]] = relationship(
        back_populates="job", cascade="all, delete-orphan", order_by="Scene.index", lazy="selectin"
    )


class Scene(Base):
    __tablename__ = "scenes"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    job_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("jobs.id", ondelete="CASCADE"))
    index: Mapped[int] = mapped_column(Integer)
    narration_text: Mapped[str] = mapped_column(Text)       # Tamil / Tanglish, spoken
    caption: Mapped[str] = mapped_column(String(120))       # short on-screen title
    visual_prompt: Mapped[str] = mapped_column(Text)        # English, for the Phase 2 video model
    setting: Mapped[str] = mapped_column(String(32))        # drives the HTML animation
    mood: Mapped[str] = mapped_column(String(32))
    audio_key: Mapped[str | None] = mapped_column(String(300))
    audio_duration_s: Mapped[float | None] = mapped_column(Float)
    status: Mapped[SceneStatus] = mapped_column(_enum(SceneStatus), default=SceneStatus.PENDING)
    error: Mapped[str | None] = mapped_column(Text)

    job: Mapped[Job] = relationship(back_populates="scenes")
