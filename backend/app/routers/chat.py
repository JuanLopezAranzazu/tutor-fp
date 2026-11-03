import json

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, field_validator, model_validator

from ..db import get_conn
from ..deps import require_role
from ..rag import HISTORY_LIMIT, retrieve, tutor_reply

router = APIRouter(tags=["chat"])
any_user = Depends(require_role("student", "admin"))


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    topic_id: int | None = None  # opcional: filtra la búsqueda vectorial por tema
    session_id: int | None = None


@router.post("/chat")
def chat(body: ChatIn, user: dict = any_user):
    history: list[dict] = []
    if body.session_id is not None:
        with get_conn() as conn:
            owned = conn.execute(
                "SELECT 1 FROM chat_sessions WHERE id = %s AND user_id = %s", (body.session_id, user["id"])
            ).fetchone()
            if not owned:
                raise HTTPException(404, "Sesión no encontrada")
            history = conn.execute(
                """SELECT sender, content FROM (
                       SELECT id, sender, content FROM chat_messages
                       WHERE session_id = %s ORDER BY id DESC LIMIT %s
                   ) t ORDER BY id""",
                (body.session_id, HISTORY_LIMIT),
            ).fetchall()

    chunks = retrieve(body.message, body.topic_id)
    reply = tutor_reply(body.message, history, chunks)

    sources = sorted({c["title"] for c in chunks})

    # Se guardan ambos mensajes juntos para no dejar turnos de usuario huérfanos.
    with get_conn() as conn:
        session_id = body.session_id
        if session_id is None:
            session_id = conn.execute(
                "INSERT INTO chat_sessions (user_id, title) VALUES (%s, %s) RETURNING id",
                (user["id"], body.message.strip()[:60]),
            ).fetchone()["id"]
        conn.execute(
            "INSERT INTO chat_messages (session_id, sender, content) VALUES (%s, 'user', %s)",
            (session_id, body.message),
        )
        conn.execute(
            "INSERT INTO chat_messages (session_id, sender, content, sources) VALUES (%s, 'assistant', %s, %s::jsonb)",
            (session_id, reply, json.dumps(sources, ensure_ascii=False)),
        )
        conn.execute("UPDATE chat_sessions SET updated_at = now() WHERE id = %s", (session_id,))

    return {"session_id": session_id, "reply": reply, "sources": sources}


@router.get("/sessions")
def list_sessions(user: dict = any_user):
    with get_conn() as conn:
        return conn.execute(
            "SELECT id, title, pinned, updated_at FROM chat_sessions WHERE user_id = %s "
            "ORDER BY pinned DESC, updated_at DESC LIMIT 100",
            (user["id"],),
        ).fetchall()


@router.get("/sessions/{session_id}/messages")
def session_messages(session_id: int, user: dict = any_user):
    with get_conn() as conn:
        if not conn.execute(
            "SELECT 1 FROM chat_sessions WHERE id = %s AND user_id = %s", (session_id, user["id"])
        ).fetchone():
            raise HTTPException(404, "Sesión no encontrada")
        return conn.execute(
            "SELECT id, sender, content, sources, created_at FROM chat_messages WHERE session_id = %s ORDER BY id",
            (session_id,),
        ).fetchall()


@router.delete("/sessions/{session_id}", status_code=204)
def delete_session(session_id: int, user: dict = any_user):
    with get_conn() as conn:
        conn.execute("DELETE FROM chat_sessions WHERE id = %s AND user_id = %s", (session_id, user["id"]))


class SessionPatch(BaseModel):
    title: str | None = Field(default=None, max_length=120)
    pinned: bool | None = None

    @field_validator("title")
    @classmethod
    def _strip_title(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()
        if not v:
            raise ValueError("El título no puede estar vacío")
        return v

    @model_validator(mode="after")
    def _not_empty(self):
        if self.title is None and self.pinned is None:
            raise ValueError("Indica al menos un campo: title o pinned")
        return self


@router.patch("/sessions/{session_id}")
def update_session(session_id: int, body: SessionPatch, user: dict = any_user):
    """Renombra y/o fija una conversación. No altera updated_at, así que no cambia su orden por fecha."""
    sets, params = [], []
    if body.title is not None:
        sets.append("title = %s")
        params.append(body.title)
    if body.pinned is not None:
        sets.append("pinned = %s")
        params.append(body.pinned)
    with get_conn() as conn:
        row = conn.execute(
            f"UPDATE chat_sessions SET {', '.join(sets)} WHERE id = %s AND user_id = %s "
            "RETURNING id, title, pinned, updated_at",
            (*params, session_id, user["id"]),
        ).fetchone()
    if not row:
        raise HTTPException(404, "Sesión no encontrada")
    return row
