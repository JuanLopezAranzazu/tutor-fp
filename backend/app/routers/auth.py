import hmac

import jwt
from fastapi import APIRouter, Depends, HTTPException
from psycopg.errors import UniqueViolation
from pydantic import BaseModel, Field

from ..config import settings
from ..db import get_conn
from ..deps import current_user
from ..security import create_token, decode_token, hash_password, verify_password

router = APIRouter(tags=["auth"])


class LoginIn(BaseModel):
    email: str
    password: str


class RegisterIn(BaseModel):
    email: str = Field(min_length=3, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=8, max_length=64)
    code: str | None = None  # código de curso; solo se exige si REGISTRATION_CODE está definido


class RefreshIn(BaseModel):
    refresh_token: str


def _token_pair(user_id: int, role: str) -> dict:
    return {
        "access_token": create_token(user_id, role, "access"),
        "refresh_token": create_token(user_id, role, "refresh"),
        "token_type": "bearer",
        "role": role,
    }


@router.post("/register", status_code=201)
def register(body: RegisterIn):
    """Registro público: siempre crea usuarios con rol 'student'."""
    if settings.registration_code and not hmac.compare_digest(
        (body.code or "").strip(), settings.registration_code
    ):
        raise HTTPException(403, "Código de registro incorrecto")
    try:
        with get_conn() as conn:
            user = conn.execute(
                "INSERT INTO users (email, password_hash, role) VALUES (%s, %s, 'student') RETURNING id, role",
                (body.email.strip().lower(), hash_password(body.password)),
            ).fetchone()
    except UniqueViolation:
        raise HTTPException(409, "Ya existe una cuenta con ese correo")
    return _token_pair(user["id"], user["role"])


@router.post("/login")
def login(body: LoginIn):
    with get_conn() as conn:
        user = conn.execute(
            "SELECT id, password_hash, role, active FROM users WHERE email = %s",
            (body.email.strip().lower(),),
        ).fetchone()
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(401, "Correo o contraseña incorrectos")
    if not user["active"]:
        raise HTTPException(403, "Tu cuenta está desactivada. Contacta a tu docente.")
    return _token_pair(user["id"], user["role"])


@router.post("/refresh")
def refresh(body: RefreshIn):
    try:
        payload = decode_token(body.refresh_token, "refresh")
    except jwt.PyJWTError:
        raise HTTPException(401, "Refresh token inválido o expirado")
    with get_conn() as conn:
        user = conn.execute("SELECT id, role, active FROM users WHERE id = %s", (int(payload["sub"]),)).fetchone()
    if not user or not user["active"]:
        raise HTTPException(401, "Usuario no encontrado")
    return _token_pair(user["id"], user["role"])


@router.get("/me")
def me(user: dict = Depends(current_user)):
    with get_conn() as conn:
        row = conn.execute("SELECT id, email, role FROM users WHERE id = %s", (user["id"],)).fetchone()
    if not row:
        raise HTTPException(401, "Usuario no encontrado")
    return row
