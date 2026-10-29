from fastapi import APIRouter, Depends, HTTPException
from psycopg.errors import ForeignKeyViolation, UniqueViolation
from pydantic import BaseModel, Field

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
