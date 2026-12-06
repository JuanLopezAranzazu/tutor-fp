import os
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))

from app.db import get_conn
from app.security import hash_password

schema = (pathlib.Path(__file__).resolve().parent.parent / "schema.sql").read_text()
email = os.environ["ADMIN_EMAIL"].lower()
password = os.environ["ADMIN_PASSWORD"]

with get_conn() as conn:
    conn.execute(schema)
    conn.execute(
        "INSERT INTO users (email, password_hash, role) VALUES (%s, %s, 'admin') ON CONFLICT (email) DO NOTHING",
        (email, hash_password(password)),
    )
print("Esquema creado y admin listo:", email)
