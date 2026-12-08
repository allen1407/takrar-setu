from __future__ import annotations

import secrets
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from sqlalchemy import Boolean, DateTime, Float, LargeBinary, String, Text, create_engine, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

from .config import settings


class Base(DeclarativeBase):
    pass


class Grievance(Base):
    __tablename__ = "grievances"
    id: Mapped[int] = mapped_column(primary_key=True)
    grievance_id: Mapped[str] = mapped_column(String(24), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(16), index=True)
    village: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    transcript: Mapped[str] = mapped_column(Text)
    transcript_edited: Mapped[bool] = mapped_column(Boolean, default=False)
    language_confidence: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    category: Mapped[str] = mapped_column(String(24), index=True)
    priority: Mapped[str] = mapped_column(String(12), index=True)
    summary_mr: Mapped[str] = mapped_column(Text)
    summary_en: Mapped[str] = mapped_column(Text)
    transcript_english: Mapped[str] = mapped_column(Text)
    location: Mapped[str] = mapped_column(String(200))
    duration: Mapped[str] = mapped_column(String(100))
    requested_action: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="registered")
    analysis_mode: Mapped[str] = mapped_column(String(20), default="ai")
    audio_data: Mapped[Optional[bytes]] = mapped_column(LargeBinary, nullable=True)  # the citizen's recording (private; officers only)
    consent: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


def _make_engine():
    url = settings.database_url
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            url = "postgresql+psycopg://" + url[len(prefix):]
    if url.startswith("sqlite:///"):
        Path(url[len("sqlite:///"):]).parent.mkdir(parents=True, exist_ok=True)
        return create_engine(url, connect_args={"check_same_thread": False})
    return create_engine(url, pool_pre_ping=True)


engine = _make_engine()
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


def init_db() -> None:
    Base.metadata.create_all(engine)


def create_grievance(fields: dict, created_at: datetime) -> Grievance:
    for _ in range(6):
        with SessionLocal() as s:
            count = s.scalar(select(func.count()).select_from(Grievance).where(Grievance.grievance_id.like(f"GRV-{created_at:%Y}-%"))) or 0
            gid = f"GRV-{created_at:%Y}-{count + 1 + secrets.randbelow(3):05d}"
            g = Grievance(grievance_id=gid, created_at=created_at, **fields)
            s.add(g)
            try:
                s.commit()
                return g
            except IntegrityError:
                s.rollback()
    raise RuntimeError("could not allocate a grievance ID")
