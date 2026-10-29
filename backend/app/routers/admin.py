import re
import uuid

import boto3
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from psycopg.errors import UniqueViolation
from pydantic import BaseModel, Field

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


@router.get("/documents")
def list_documents(user: dict = admin_only):
    with get_conn() as conn:
        return conn.execute(
            """SELECT d.id, d.title, d.topic_id, t.name AS topic_name,
                      (SELECT count(*) FROM document_chunks c WHERE c.document_id = d.id) AS chunks
               FROM documents d JOIN topics t ON t.id = d.topic_id
               ORDER BY d.id DESC"""
        ).fetchall()


@router.delete("/documents/{doc_id}", status_code=204)
def delete_document(doc_id: int, user: dict = admin_only):
    with get_conn() as conn:
        row = conn.execute("DELETE FROM documents WHERE id = %s RETURNING s3_key", (doc_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Documento no encontrado")
    # Los fragmentos se eliminaron en cascada (ON DELETE CASCADE); ahora el archivo original.
    s3.delete_object(Bucket=settings.docs_bucket, Key=row["s3_key"])


class UserIn(BaseModel):
    email: str
    password: str = Field(min_length=8)
    role: str = Field(default="student", pattern="^(student|admin)$")


@router.post("/users", status_code=201)
def create_user(body: UserIn, user: dict = admin_only):
    try:
        with get_conn() as conn:
            return conn.execute(
                "INSERT INTO users (email, password_hash, role) VALUES (%s, %s, %s) RETURNING id, email, role",
                (body.email.strip().lower(), hash_password(body.password), body.role),
            ).fetchone()
    except UniqueViolation:
        raise HTTPException(409, "Ya existe un usuario con ese correo")
