import json

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from ..db import get_conn
from ..deps import current_user
from ..quiz import generate_questions

router = APIRouter()
any_user = Depends(current_user)

MAX_PER_HOUR = 10  # la generación llama al modelo: limitamos para controlar el costo


class QuizIn(BaseModel):
    topic_id: int | None = None  # None = todos los temas
    count: int = Field(default=5, ge=3, le=10)
    difficulty: str = Field(default="intermediate", pattern="^(basic|intermediate|advanced)$")


class AnswerIn(BaseModel):
    question: int = Field(ge=0)
    selected: int = Field(ge=0, le=3)


def _load(value):
    return json.loads(value) if isinstance(value, str) else value


def _view(row: dict) -> dict:
    """Vista pública del quiz: las respuestas correctas solo se revelan en preguntas ya contestadas."""
    questions, answers = _load(row["questions"]), _load(row["answers"])
    items = []
    for i, q in enumerate(questions):
        item = {"index": i, "question": q["question"], "options": q["options"], "result": None}
        if str(i) in answers:
            selected = answers[str(i)]
            item["result"] = {
                "selected": selected,
                "correct_index": q["answer"],
                "correct": selected == q["answer"],
                "explanation": q["explanation"],
            }
        items.append(item)
    return {
        "id": row["id"],
        "topic_id": row["topic_id"],
        "topic_name": row["topic_name"],
        "difficulty": row["difficulty"],
        "created_at": row["created_at"],
        "completed_at": row["completed_at"],
        "score": row["score"],
        "total": len(questions),
        "answered": len(answers),
        "questions": items,
    }


COLUMNS = "id, topic_id, topic_name, difficulty, questions, answers, score, created_at, completed_at"


@router.post("/quizzes", status_code=201)
def create_quiz(body: QuizIn, user: dict = any_user):
    topic_name = "Todos los temas"
    with get_conn() as conn:
        if body.topic_id is not None:
            topic = conn.execute("SELECT name FROM topics WHERE id = %s", (body.topic_id,)).fetchone()
            if not topic:
                raise HTTPException(404, "Tema no encontrado")
            topic_name = topic["name"]
        recent = conn.execute(
            "SELECT count(*) AS n FROM quizzes WHERE user_id = %s AND created_at > now() - interval '1 hour'",
            (user["id"],),
        ).fetchone()["n"]
        if recent >= MAX_PER_HOUR:
            raise HTTPException(429, "Has generado muchos quizzes seguidos. Inténtalo de nuevo en un rato.")

    questions = generate_questions(body.topic_id, body.count, body.difficulty)  # sin conexión abierta

    with get_conn() as conn:
        row = conn.execute(
            f"""INSERT INTO quizzes (user_id, topic_id, topic_name, difficulty, questions)
                VALUES (%s, %s, %s, %s, %s::jsonb) RETURNING {COLUMNS}""",
            (user["id"], body.topic_id, topic_name, body.difficulty, json.dumps(questions, ensure_ascii=False)),
        ).fetchone()
    return _view(row)


@router.get("/quizzes")
def list_quizzes(user: dict = any_user):
    with get_conn() as conn:
        rows = conn.execute(
            f"SELECT {COLUMNS} FROM quizzes WHERE user_id = %s ORDER BY created_at DESC, id DESC LIMIT 50",
            (user["id"],),
        ).fetchall()
    return [{k: v for k, v in _view(r).items() if k != "questions"} for r in rows]


def _get_row(conn, quiz_id: int, user_id: int, lock: bool = False) -> dict:
    row = conn.execute(
        f"SELECT {COLUMNS} FROM quizzes WHERE id = %s AND user_id = %s" + (" FOR UPDATE" if lock else ""),
        (quiz_id, user_id),
    ).fetchone()
    if not row:
        raise HTTPException(404, "Quiz no encontrado")
    return row


@router.get("/quizzes/{quiz_id}")
def get_quiz(quiz_id: int, user: dict = any_user):
    with get_conn() as conn:
        return _view(_get_row(conn, quiz_id, user["id"]))


@router.post("/quizzes/{quiz_id}/answer")
def answer_question(quiz_id: int, body: AnswerIn, user: dict = any_user):
    with get_conn() as conn:
        row = _get_row(conn, quiz_id, user["id"], lock=True)
        questions, answers = _load(row["questions"]), _load(row["answers"])
        if body.question >= len(questions):
            raise HTTPException(422, "La pregunta no existe")
        if str(body.question) in answers:
            raise HTTPException(409, "Esa pregunta ya fue respondida")
        q = questions[body.question]
        answers[str(body.question)] = body.selected

        done = len(answers) == len(questions)
        score = sum(1 for i, a in answers.items() if questions[int(i)]["answer"] == a) if done else None
        conn.execute(
            """UPDATE quizzes SET answers = %s::jsonb, score = %s,
                      completed_at = CASE WHEN %s THEN now() ELSE completed_at END
               WHERE id = %s""",
            (json.dumps(answers), score, done, quiz_id),
        )
    return {
        "correct": body.selected == q["answer"],
        "correct_index": q["answer"],
        "explanation": q["explanation"],
        "completed": done,
        "score": score,
        "total": len(questions),
    }


@router.delete("/quizzes/{quiz_id}", status_code=204)
def delete_quiz(quiz_id: int, user: dict = any_user):
    with get_conn() as conn:
        row = conn.execute(
            "DELETE FROM quizzes WHERE id = %s AND user_id = %s RETURNING id", (quiz_id, user["id"])
        ).fetchone()
    if not row:
        raise HTTPException(404, "Quiz no encontrado")
