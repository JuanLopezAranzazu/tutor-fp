from fastapi import APIRouter, Depends, HTTPException
from psycopg.errors import ForeignKeyViolation, UniqueViolation
from pydantic import BaseModel, Field, field_validator, model_validator

from ..db import get_conn
from ..deps import current_user, require_role

router = APIRouter(tags=["topics"])


class TopicIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str | None = None


@router.get("/topics")
def list_topics(user: dict = Depends(current_user)):
    with get_conn() as conn:
        return conn.execute("SELECT id, name, description FROM topics ORDER BY name").fetchall()


@router.post("/topics", status_code=201)
def create_topic(body: TopicIn, user: dict = Depends(require_role("admin"))):
    try:
        with get_conn() as conn:
            return conn.execute(
                "INSERT INTO topics (name, description) VALUES (%s, %s) RETURNING id, name, description",
                (body.name.strip(), body.description),
            ).fetchone()
    except UniqueViolation:
        raise HTTPException(409, "Ya existe un tema con ese nombre")


@router.delete("/topics/{topic_id}", status_code=204)
def delete_topic(topic_id: int, user: dict = Depends(require_role("admin"))):
    try:
        with get_conn() as conn:
            conn.execute("DELETE FROM topics WHERE id = %s", (topic_id,))
    except ForeignKeyViolation:
        raise HTTPException(409, "El tema tiene documentos; elimínalos primero")


class TopicPatch(BaseModel):
    name: str | None = Field(default=None, max_length=120)
    description: str | None = None  # "" o null => se borra la descripción

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()
        if not v:
            raise ValueError("El nombre no puede estar vacío")
        return v

    @model_validator(mode="after")
    def _not_empty(self):
        if not self.model_fields_set & {"name", "description"}:
            raise ValueError("Indica al menos un campo: name o description")
        return self


@router.patch("/topics/{topic_id}")
def update_topic(topic_id: int, body: TopicPatch, user: dict = Depends(require_role("admin"))):
    sets, params = [], []
    if body.name is not None:
        sets.append("name = %s")
        params.append(body.name)
    if "description" in body.model_fields_set:
        sets.append("description = %s")
        params.append((body.description or "").strip() or None)
    if not sets:
        raise HTTPException(422, "El nombre no puede ser nulo")
    try:
        with get_conn() as conn:
            row = conn.execute(
                f"UPDATE topics SET {', '.join(sets)} WHERE id = %s RETURNING id, name, description",
                (*params, topic_id),
            ).fetchone()
    except UniqueViolation:
        raise HTTPException(409, "Ya existe un tema con ese nombre")
    if not row:
        raise HTTPException(404, "Tema no encontrado")
    return row
