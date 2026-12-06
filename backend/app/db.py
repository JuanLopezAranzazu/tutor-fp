from contextlib import contextmanager

import psycopg
from psycopg.rows import dict_row

from .config import settings


@contextmanager
def get_conn():
    """Una conexión por operación (adecuado para Lambda + Neon pooler).

    Hace commit al salir sin errores y rollback si hay excepción.
    """
    with psycopg.connect(
        settings.database_url,
        row_factory=dict_row,
        prepare_threshold=None,
        connect_timeout=10,
    ) as conn:
        yield conn
