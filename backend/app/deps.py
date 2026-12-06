import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .db import get_conn
from .security import decode_token

bearer = HTTPBearer(auto_error=False)


def current_user(creds: HTTPAuthorizationCredentials | None = Depends(bearer)) -> dict:
    if creds is None:
        raise HTTPException(401, "No autenticado")
    try:
        payload = decode_token(creds.credentials, "access")
    except jwt.PyJWTError:
        raise HTTPException(401, "Token inválido o expirado")
    with get_conn() as conn:
        row = conn.execute(
            "SELECT id, role, active FROM users WHERE id = %s", (int(payload["sub"]),)
        ).fetchone()
    if not row or not row["active"]:
        raise HTTPException(401, "Cuenta no disponible")
    return {"id": row["id"], "role": row["role"]}


def require_role(*roles: str):
    def dependency(user: dict = Depends(current_user)) -> dict:
        if user["role"] not in roles:
            raise HTTPException(403, "No tienes permisos para esta acción")
        return user

    return dependency
