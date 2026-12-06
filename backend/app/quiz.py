import json
import random
import re
from fastapi import HTTPException
from .bedrock import converse
from .db import get_conn

DIFFICULTY_HINTS = {
    "basic": "Nivel básico: definiciones, vocabulario y reconocimiento de conceptos y de código simple.",
    "intermediate": "Nivel intermedio: aplicar conceptos, predecir el resultado de código corto, elegir la definición correcta.",
    "advanced": "Nivel avanzado: razonar sobre casos borde, tipos, composición, recursión y comparar enfoques.",
}

QUIZ_SYSTEM = """Eres un generador de preguntas de opción múltiple para un curso de Programación Funcional en Scala.

REGLAS OBLIGATORIAS:
1. Genera exactamente {n} preguntas basadas ÚNICAMENTE en el material de <contexto>.
2. {difficulty}
3. Cada pregunta debe tener exactamente 4 opciones, con solo 1 opción correcta. Las incorrectas deben ser distracciones plausibles.
4. No repitas preguntas ni conceptos dentro del mismo quiz.
5. La explicación (1-2 frases) debe ser concisa, justificando la opción correcta.
6. Notación: Utiliza `código` en línea o bloques con sintaxis Scala si aplica.
7. Responde EXCLUSIVAMENTE con un objeto JSON válido con esta estructura exacta:
{{"questions":[{{"question":"...","options":["...","...","...","..."],"answer":0,"explanation":"..."}}]}}
El campo "answer" debe ser un entero entre 0 y 3."""


def sample_chunks(topic_id: int | None, limit: int = 10) -> list[dict]:
    """Obtiene fragmentos representativos sin sobrecargar el contexto de tokens."""
    where_clause = "WHERE c.topic_id = %s" if topic_id is not None else ""
    params = (topic_id, limit) if topic_id is not None else (limit,)
    
    sql = f"""
        SELECT title, topic, content FROM (
            SELECT d.title, t.name AS topic, c.content,
                   row_number() OVER (PARTITION BY c.topic_id ORDER BY random()) AS rn
            FROM document_chunks c
            JOIN documents d ON d.id = c.document_id
            JOIN topics t ON t.id = c.topic_id
            {where_clause}
        ) x
        WHERE rn <= %s
        ORDER BY random()
    """
    with get_conn() as conn:
        return conn.execute(sql, params).fetchall()


def _extract_json(text: str) -> dict:
    """Extrae y limpia JSON incluso si la respuesta incluye marcas Markdown o texto adicional."""
    # Eliminar bloques de código markdown ```json ... ```
    text = re.sub(r"```(?:json)?", "", text).strip()
    
    start = text.find("{")
    end = text.rfind("}")
    
    if start == -1 or end == -1 or end <= start:
        raise ValueError("No se encontró una estructura JSON válida en la respuesta del modelo.")
        
    json_str = text[start : end + 1]

    json_str = re.sub(r",\s*([\]}])", r"\1", json_str)
    
    return json.loads(json_str)


def _clean(raw: dict, rng: random.Random) -> list[dict]:
    """Valida individualmente cada pregunta y baraja las opciones de forma segura."""
    out = []
    seen = set()
    
    questions_list = raw.get("questions", []) if isinstance(raw, dict) else []
    
    for q in questions_list:
        try:
            question = str(q["question"]).strip()
            options = [str(o).strip() for o in q["options"]]
            answer = int(q["answer"])
            explanation = str(q.get("explanation", "")).strip()
        except (KeyError, TypeError, ValueError):
            continue

        if not question or len(options) != 4 or not all(options) or len(set(options)) != 4:
            continue
            
        if not (0 <= answer <= 3) or question.lower() in seen:
            continue

        seen.add(question.lower())
        order = list(range(4))
        rng.shuffle(order)
        
        out.append({
            "question": question,
            "options": [options[i] for i in order],
            "answer": order.index(answer),
            "explanation": explanation,
        })
        
    return out


def generate_questions(topic_id: int | None, count: int, difficulty: str) -> list[dict]:
    chunks = sample_chunks(topic_id)
    if not chunks:
        raise HTTPException(409, "Aún no hay material suficiente para generar un quiz sobre este tema.")
        
    # Limitar el tamaño del contexto para evitar truncation en respuestas de Bedrock
    context_parts = []
    for i, c in enumerate(chunks[:8]):  # Tomamos máximo 8 chunks para controlar el consumo de tokens
        content_snippet = c['content'][:1200]  # Recorte de seguridad por chunk
        context_parts.append(f"[{i + 1}] ({c['topic']} - {c['title']})\n{content_snippet}")
        
    context = "\n\n".join(context_parts)
    
    diff_hint = DIFFICULTY_HINTS.get(difficulty, DIFFICULTY_HINTS["intermediate"])
    system_prompt = QUIZ_SYSTEM.format(n=count, difficulty=diff_hint)
    
    messages = [
        {
            "role": "user", 
            "content": [{"text": f"<contexto>\n{context}\n</contexto>\n\nGenera el quiz en JSON."}]
        }
    ]

    rng = random.Random()
    
    # 2 Intentos con variación de temperatura si el primer intento falla
    temperatures = [0.2, 0.4]
    
    for attempt in range(2):
        try:
            raw_response = converse(
                system_prompt, 
                messages, 
                max_tokens=4096,  # Aumentado para evitar JSON incompleto
                temperature=temperatures[attempt]
            )
            
            parsed_json = _extract_json(raw_response)
            questions = _clean(parsed_json, rng)
            
            if len(questions) >= count:
                return questions[:count]
            elif questions:
                # Si obtuvo al menos la mitad de preguntas válidas, retornar lo que tiene
                return questions
                
        except Exception:
            continue

    raise HTTPException(502, "No se pudo generar el quiz. Inténtalo de nuevo en unos segundos.")
