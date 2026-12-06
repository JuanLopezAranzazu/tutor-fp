import re
import uuid

import boto3
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from psycopg.errors import UniqueViolation
from pydantic import BaseModel, Field, field_validator, model_validator

from ..bedrock import embed_many, vec_literal
from ..config import settings
from ..db import get_conn
from ..deps import require_role
from ..ingest import chunk_text, extract_text
from ..security import hash_password

router = APIRouter(prefix="/admin", tags=["admin"])
admin_only = Depends(require_role("admin"))
s3 = boto3.client("s3")

# Lambda admite 6 MB de payload (y API Gateway codifica binarios): se limita a 4 MB.
MAX_BYTES = 4 * 1024 * 1024


@router.post("/documents", status_code=201)
def upload_document(
    file: UploadFile = File(...),
    title: str = Form(...),
    topic_id: int = Form(...),
    user: dict = admin_only,
):
    filename = file.filename or "documento"
    ext = filename.rsplit(".", 1)[-1].lower()
    if ext not in {"pdf", "md", "txt"}:
        raise HTTPException(415, "Solo se aceptan archivos PDF, MD o TXT")
    data = file.file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(413, "El archivo supera los 4 MB")

    with get_conn() as conn:
        if not conn.execute("SELECT 1 FROM topics WHERE id = %s", (topic_id,)).fetchone():
            raise HTTPException(404, "Tema no encontrado")

    try:
        text = extract_text(ext, data)
    except Exception:
        raise HTTPException(422, "No se pudo leer el archivo")
    chunks = chunk_text(text)
    if not chunks:
        raise HTTPException(422, "El archivo no tiene texto extraíble (¿es un PDF escaneado?)")

    # Se generan los embeddings antes de guardar nada, para no dejar datos a medias.
    vectors = embed_many(chunks)

    key = f"documents/{topic_id}/{uuid.uuid4().hex}-{re.sub(r'[^A-Za-z0-9._-]', '_', filename)}"
    s3.put_object(
        Bucket=settings.docs_bucket,
        Key=key,
        Body=data,
        ContentType=file.content_type or "application/octet-stream",
    )
    try:
        with get_conn() as conn:
            doc = conn.execute(
                "INSERT INTO documents (title, s3_key, topic_id, uploaded_by) VALUES (%s, %s, %s, %s) RETURNING id",
                (title.strip(), key, topic_id, user["id"]),
            ).fetchone()
            with conn.cursor() as cur:
                cur.executemany(
                    "INSERT INTO document_chunks (document_id, topic_id, content, embedding) "
                    "VALUES (%s, %s, %s, %s::vector)",
                    [(doc["id"], topic_id, c, vec_literal(v)) for c, v in zip(chunks, vectors)],
                )
    except Exception:
        s3.delete_object(Bucket=settings.docs_bucket, Key=key)
        raise
    return {"id": doc["id"], "chunks": len(chunks)}


DOC_SELECT = """SELECT d.id, d.title, d.topic_id, t.name AS topic_name,
                      (SELECT count(*) FROM document_chunks c WHERE c.document_id = d.id) AS chunks
               FROM documents d JOIN topics t ON t.id = d.topic_id"""


@router.get("/documents")
def list_documents(user: dict = admin_only):
    with get_conn() as conn:
        return conn.execute(f"{DOC_SELECT} ORDER BY d.id DESC").fetchall()


class DocumentPatch(BaseModel):
    title: str | None = Field(default=None, max_length=300)
    topic_id: int | None = None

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
        if self.title is None and self.topic_id is None:
            raise ValueError("Indica al menos un campo: title o topic_id")
        return self


@router.patch("/documents/{doc_id}")
def update_document(doc_id: int, body: DocumentPatch, user: dict = admin_only):
    """Cambia el título y/o el tema. Al mover de tema se actualizan también sus fragmentos,
    porque la búsqueda vectorial filtra por document_chunks.topic_id."""
    with get_conn() as conn:
        if body.topic_id is not None and not conn.execute(
            "SELECT 1 FROM topics WHERE id = %s", (body.topic_id,)
        ).fetchone():
            raise HTTPException(404, "Tema no encontrado")
        sets, params = [], []
        if body.title is not None:
            sets.append("title = %s")
            params.append(body.title)
        if body.topic_id is not None:
            sets.append("topic_id = %s")
            params.append(body.topic_id)
        if not conn.execute(
            f"UPDATE documents SET {', '.join(sets)} WHERE id = %s RETURNING id", (*params, doc_id)
        ).fetchone():
            raise HTTPException(404, "Documento no encontrado")
        if body.topic_id is not None:
            conn.execute("UPDATE document_chunks SET topic_id = %s WHERE document_id = %s", (body.topic_id, doc_id))
        return conn.execute(f"{DOC_SELECT} WHERE d.id = %s", (doc_id,)).fetchone()


@router.delete("/documents/{doc_id}", status_code=204)
def delete_document(doc_id: int, user: dict = admin_only):
    with get_conn() as conn:
        row = conn.execute("DELETE FROM documents WHERE id = %s RETURNING s3_key", (doc_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Documento no encontrado")
    # Los fragmentos se eliminaron en cascada (ON DELETE CASCADE); ahora el archivo original.
    s3.delete_object(Bucket=settings.docs_bucket, Key=row["s3_key"])


EMAIL_PATTERN = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
ROLE_PATTERN = "^(student|admin)$"


class UserIn(BaseModel):
    email: str = Field(min_length=3, max_length=254, pattern=EMAIL_PATTERN)
    password: str = Field(min_length=8, max_length=64)
    role: str = Field(default="student", pattern=ROLE_PATTERN)


class UserPatch(BaseModel):
    role: str | None = Field(default=None, pattern=ROLE_PATTERN)
    active: bool | None = None
    password: str | None = Field(default=None, min_length=8, max_length=64)

    @model_validator(mode="after")
    def _not_empty(self):
        if self.role is None and self.active is None and self.password is None:
            raise ValueError("Indica al menos un campo: role, active o password")
        return self


USER_COLUMNS = "id, email, role, active, created_at"


@router.get("/users")
def list_users(user: dict = admin_only):
    with get_conn() as conn:
        return conn.execute(
            f"""SELECT {USER_COLUMNS},
                       (SELECT count(*) FROM chat_sessions s WHERE s.user_id = users.id) AS conversations
                FROM users ORDER BY created_at DESC, id DESC"""
        ).fetchall()


@router.post("/users", status_code=201)
def create_user(body: UserIn, user: dict = admin_only):
    try:
        with get_conn() as conn:
            return conn.execute(
                f"INSERT INTO users (email, password_hash, role) VALUES (%s, %s, %s) RETURNING {USER_COLUMNS}",
                (body.email.strip().lower(), hash_password(body.password), body.role),
            ).fetchone()
    except UniqueViolation:
        raise HTTPException(409, "Ya existe un usuario con ese correo")


@router.patch("/users/{user_id}")
def update_user(user_id: int, body: UserPatch, user: dict = admin_only):
    # Un admin no puede quitarse a sí mismo el rol ni desactivarse: así siempre queda al menos un admin activo.
    if user_id == user["id"] and (
        (body.role is not None and body.role != "admin") or body.active is False
    ):
        raise HTTPException(400, "No puedes cambiar tu propio rol ni desactivar tu propia cuenta")
    sets, params = [], []
    if body.role is not None:
        sets.append("role = %s")
        params.append(body.role)
    if body.active is not None:
        sets.append("active = %s")
        params.append(body.active)
    if body.password is not None:
        sets.append("password_hash = %s")
        params.append(hash_password(body.password))
    with get_conn() as conn:
        row = conn.execute(
            f"UPDATE users SET {', '.join(sets)} WHERE id = %s RETURNING {USER_COLUMNS}",
            (*params, user_id),
        ).fetchone()
    if not row:
        raise HTTPException(404, "Usuario no encontrado")
    return row


@router.delete("/users/{user_id}", status_code=204)
def delete_user(user_id: int, user: dict = admin_only):
    if user_id == user["id"]:
        raise HTTPException(400, "No puedes eliminar tu propia cuenta")
    with get_conn() as conn:
        # Sus conversaciones se eliminan en cascada; los documentos que subió se conservan (uploaded_by -> NULL).
        row = conn.execute("DELETE FROM users WHERE id = %s RETURNING id", (user_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Usuario no encontrado")
