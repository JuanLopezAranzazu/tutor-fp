from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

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
            "INSERT INTO chat_messages (session_id, sender, content) VALUES (%s, 'assistant', %s)",
            (session_id, reply),
        )
        conn.execute("UPDATE chat_sessions SET updated_at = now() WHERE id = %s", (session_id,))

    sources = sorted({c["title"] for c in chunks})
    return {"session_id": session_id, "reply": reply, "sources": sources}


@router.get("/sessions")
def list_sessions(user: dict = any_user):
    with get_conn() as conn:
        return conn.execute(
            "SELECT id, title, updated_at FROM chat_sessions WHERE user_id = %s ORDER BY updated_at DESC LIMIT 100",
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
            "SELECT id, sender, content, created_at FROM chat_messages WHERE session_id = %s ORDER BY id",
            (session_id,),
        ).fetchall()


@router.delete("/sessions/{session_id}", status_code=204)
def delete_session(session_id: int, user: dict = any_user):
    with get_conn() as conn:
        conn.execute("DELETE FROM chat_sessions WHERE id = %s AND user_id = %s", (session_id, user["id"]))
