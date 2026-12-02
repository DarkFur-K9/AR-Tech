from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, EmailStr
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import (
    ADMIN_COOKIE_NAME,
    create_access_token,
    require_admin,
    verify_password,
)
from app.db.models import Admin
from app.db.session import get_db

router = APIRouter(prefix="/api/v1/admin/auth", tags=["admin-auth"])


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class AdminProfile(BaseModel):
    id: str
    email: str
    full_name: str | None = None


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    admin: AdminProfile


@router.post("/login", response_model=LoginResponse)
def login(
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    admin = db.scalar(select(Admin).where(Admin.email == payload.email))
    if not admin or not verify_password(payload.password, admin.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    admin.last_login_at = datetime.now(timezone.utc)
    db.commit()

    token = create_access_token(admin.id, admin.email)
    response.set_cookie(
        key=ADMIN_COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        secure=True,
    )

    return LoginResponse(
        access_token=token,
        admin=AdminProfile(
            id=str(admin.id),
            email=admin.email,
            full_name=admin.full_name,
        ),
    )


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(key=ADMIN_COOKIE_NAME)
    return {"message": "Logged out"}


@router.get("/me", response_model=AdminProfile)
def me(admin: Admin = Depends(require_admin)):
    return AdminProfile(
        id=str(admin.id),
        email=admin.email,
        full_name=admin.full_name,
    )
