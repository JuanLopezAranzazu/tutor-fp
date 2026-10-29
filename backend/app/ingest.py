import io
import re

from pypdf import PdfReader


def extract_text(ext: str, data: bytes) -> str:
    if ext == "pdf":
        reader = PdfReader(io.BytesIO(data))
        text = "\n\n".join((page.extract_text() or "") for page in reader.pages)
    elif ext in ("md", "txt"):
        text = data.decode("utf-8", errors="replace")
    else:
        raise ValueError("Formato no soportado")
    return text.replace("\x00", "")


def chunk_text(text: str, size: int = 1000, overlap: int = 150) -> list[str]:
    """Agrupa párrafos hasta ~`size` caracteres; divide los párrafos largos con solapamiento."""
    chunks: list[str] = []
    buf = ""
    for para in re.split(r"\n\s*\n", text):
        para = para.strip()
        if not para:
            continue
        if len(buf) + len(para) + 2 <= size:
            buf = f"{buf}\n\n{para}" if buf else para
            continue
        if buf:
            chunks.append(buf)
        while len(para) > size:
            chunks.append(para[:size])
            para = para[size - overlap :]
        buf = para
    if buf:
        chunks.append(buf)
    return chunks
