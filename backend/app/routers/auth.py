import hmac

import jwt
from fastapi import APIRouter, Depends, HTTPException
from psycopg.errors import UniqueViolation
from pydantic import BaseModel, Field, field_validator, model_validator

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


PROFILE_COLUMNS = "id, email, name, role, created_at"


@router.get("/me")
def me(user: dict = Depends(current_user)):
    with get_conn() as conn:
        row = conn.execute(f"SELECT {PROFILE_COLUMNS} FROM users WHERE id = %s", (user["id"],)).fetchone()
    if not row:
        raise HTTPException(401, "Usuario no encontrado")
    return row


class ProfilePatch(BaseModel):
    name: str | None = Field(default=None, max_length=80)  # "" => se borra el nombre
    email: str | None = Field(default=None, min_length=3, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    new_password: str | None = Field(default=None, min_length=8, max_length=64)
    current_password: str | None = Field(default=None, max_length=128)

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str | None) -> str | None:
        return v.strip() if v is not None else None

    @model_validator(mode="after")
    def _not_empty(self):
        if not self.model_fields_set & {"name", "email", "new_password"}:
            raise ValueError("Indica al menos un campo: name, email o new_password")
        return self


def _check_password(conn, user_id: int, password: str | None) -> None:
    row = conn.execute("SELECT password_hash FROM users WHERE id = %s", (user_id,)).fetchone()
    if not row or not password or not verify_password(password, row["password_hash"]):
        # 400 (y no 401) a propósito: el cliente trata un 401 como sesión caducada.
        raise HTTPException(400, "La contraseña actual no es correcta")


@router.patch("/me")
def update_me(body: ProfilePatch, user: dict = Depends(current_user)):
    """Actualiza nombre, correo y/o contraseña propios. Cambiar correo o contraseña exige la contraseña actual."""
    sets, params = [], []
    if "name" in body.model_fields_set:
        sets.append("name = %s")
        params.append(body.name or None)
    if body.email is not None:
        sets.append("email = %s")
        params.append(body.email.strip().lower())
    if body.new_password is not None:
        sets.append("password_hash = %s")
        params.append(hash_password(body.new_password))
    if not sets:
        raise HTTPException(422, "No hay cambios que guardar")
    try:
        with get_conn() as conn:
            if body.email is not None or body.new_password is not None:
                _check_password(conn, user["id"], body.current_password)
            return conn.execute(
                f"UPDATE users SET {', '.join(sets)} WHERE id = %s RETURNING {PROFILE_COLUMNS}",
                (*params, user["id"]),
            ).fetchone()
    except UniqueViolation:
        raise HTTPException(409, "Ya existe una cuenta con ese correo")


class DeleteAccountIn(BaseModel):
    password: str = Field(max_length=128)


@router.post("/me/delete", status_code=204)
def delete_me(body: DeleteAccountIn, user: dict = Depends(current_user)):
    """Elimina la cuenta propia y, en cascada, sus conversaciones. Pide la contraseña como confirmación."""
    with get_conn() as conn:
        _check_password(conn, user["id"], body.password)
        if user["role"] == "admin":
            others = conn.execute(
                "SELECT count(*) AS n FROM users WHERE role = 'admin' AND active AND id <> %s", (user["id"],)
            ).fetchone()["n"]
            if not others:
                raise HTTPException(400, "Eres el único administrador activo. Asigna ese rol a otra persona antes de eliminar tu cuenta.")
        conn.execute("DELETE FROM users WHERE id = %s", (user["id"],))
