from pathlib import Path
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.core.config import BACKEND_DIR, get_settings
from app.core.security import hash_password
from app.db.models import Admin
from app.db.session import get_engine, get_session_local


def run_migrations() -> None:
    migration_file = BACKEND_DIR / "migrations" / "001_initial_schema.sql"
    sql = migration_file.read_text(encoding="utf-8")
    engine = get_engine()
    with engine.begin() as conn:
        conn.execute(text(sql))


def seed_initial_admin(db: Session) -> None:
    settings = get_settings()
    if not settings.ADMIN_EMAIL or not settings.ADMIN_PASSWORD:
        return

    existing = db.scalar(select(Admin).where(Admin.email == settings.ADMIN_EMAIL))
    if existing:
        return

    admin = Admin(
        email=settings.ADMIN_EMAIL,
        password_hash=hash_password(settings.ADMIN_PASSWORD),
        full_name="Administrator",
    )
    db.add(admin)
    db.commit()


def init_db() -> None:
    run_migrations()
    SessionLocal = get_session_local()
    db = SessionLocal()
    try:
        seed_initial_admin(db)
    finally:
        db.close()


if __name__ == "__main__":
    init_db()
    print("Migrations applied and initial admin verified.")
