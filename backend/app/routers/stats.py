from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Depends, HTTPException, Query

from ..db import get_conn
from ..deps import current_user, require_role

router = APIRouter()
any_user = Depends(current_user)
admin_only = Depends(require_role("admin"))

WINDOW_DAYS = 30
QUIZ_PCT = "score::float / NULLIF(jsonb_array_length(questions), 0)"


def _window(tz_name: str) -> tuple[ZoneInfo, date, datetime]:
    """Zona del cliente, hoy en esa zona y el instante en que empieza la ventana de 30 días."""
    try:
        tz = ZoneInfo(tz_name)
    except (ZoneInfoNotFoundError, ValueError):
        raise HTTPException(422, "Zona horaria no válida")
    today = datetime.now(tz).date()
    start = today - timedelta(days=WINDOW_DAYS - 1)
    return tz, today, datetime.combine(start, time.min, tzinfo=tz)


def _pct(value: float | None) -> int | None:
    return None if value is None else round(value * 100)


def _fill_days(today: date, rows: dict[date, dict], keys: tuple[str, ...]) -> list[dict]:
    """Serie diaria sin huecos: los días sin actividad salen con ceros."""
    out = []
    for i in range(WINDOW_DAYS - 1, -1, -1):
        day = today - timedelta(days=i)
        row = rows.get(day, {})
        out.append({"day": day.isoformat(), **{k: int(row.get(k, 0)) for k in keys}})
    return out


def _streak(active: set[date], today: date) -> int:
    """Días seguidos con actividad. Si hoy aún no hay, la racha de ayer sigue viva."""
    day = today if today in active else today - timedelta(days=1)
    n = 0
    while day in active:
        n += 1
        day -= timedelta(days=1)
    return n


@router.get("/stats/me")
def my_stats(tz: str = Query(default="UTC", max_length=64), user: dict = any_user):
    zone, today, start = _window(tz)
    uid = user["id"]
    with get_conn() as conn:
        totals = conn.execute(
            """SELECT
                 (SELECT count(*) FROM chat_sessions WHERE user_id = %s) AS conversations,
                 (SELECT count(*) FROM chat_messages m JOIN chat_sessions s ON s.id = m.session_id
                   WHERE s.user_id = %s AND m.sender = 'user') AS questions,
                 (SELECT count(*) FROM quizzes WHERE user_id = %s) AS quizzes_started""",
            (uid, uid, uid),
        ).fetchone()
        msg_days = conn.execute(
            """SELECT (m.created_at AT TIME ZONE %s)::date AS day, count(*) AS messages
               FROM chat_messages m JOIN chat_sessions s ON s.id = m.session_id
               WHERE s.user_id = %s AND m.sender = 'user' AND m.created_at >= %s GROUP BY 1""",
            (tz, uid, start),
        ).fetchall()
        quiz_days = conn.execute(
            """SELECT (completed_at AT TIME ZONE %s)::date AS day, count(*) AS quizzes
               FROM quizzes WHERE user_id = %s AND completed_at >= %s GROUP BY 1""",
            (tz, uid, start),
        ).fetchall()
        quizzes = conn.execute(
            f"""SELECT id, topic_id, topic_name, {QUIZ_PCT} AS pct, completed_at
                FROM quizzes WHERE user_id = %s AND completed_at IS NOT NULL
                ORDER BY completed_at DESC LIMIT 200""",
            (uid,),
        ).fetchall()

    rows: dict[date, dict] = {}
    for r in msg_days:
        rows.setdefault(r["day"], {})["messages"] = r["messages"]
    for r in quiz_days:
        rows.setdefault(r["day"], {})["quizzes"] = r["quizzes"]
    activity = _fill_days(today, rows, ("messages", "quizzes"))
    active = {date.fromisoformat(a["day"]) for a in activity if a["messages"] or a["quizzes"]}

    by_topic: dict[str, dict] = {}
    for q in quizzes:  # ordenados del más reciente al más antiguo
        t = by_topic.setdefault(q["topic_name"], {"topic": q["topic_name"], "topic_id": q["topic_id"], "pcts": []})
        t["pcts"].append(q["pct"] or 0)
    quiz_by_topic = sorted(
        (
            {
                "topic": t["topic"],
                "topic_id": t["topic_id"],
                "attempts": len(t["pcts"]),
                "avg_pct": _pct(sum(t["pcts"]) / len(t["pcts"])),
                "best_pct": _pct(max(t["pcts"])),
            }
            for t in by_topic.values()
        ),
        key=lambda t: t["avg_pct"],
    )
    trend = [
        {
            "id": q["id"],
            "day": q["completed_at"].astimezone(zone).date().isoformat(),
            "label": q["completed_at"].astimezone(zone).strftime("%d/%m"),
            "topic": q["topic_name"],
            "pct": _pct(q["pct"] or 0),
        }
        for q in reversed(quizzes[:10])
    ]
    avg = _pct(sum(q["pct"] or 0 for q in quizzes) / len(quizzes)) if quizzes else None

    return {
        "totals": {
            **totals,
            "quizzes_completed": len(quizzes),
            "avg_quiz_pct": avg,
            "active_days": len(active),
            "streak": _streak(active, today),
        },
        "activity": activity,
        "quiz_by_topic": quiz_by_topic,
        "quiz_trend": trend,
    }


@router.get("/admin/stats")
def course_stats(tz: str = Query(default="UTC", max_length=64), user: dict = admin_only):
    _, today, start = _window(tz)
    week = datetime.now().astimezone() - timedelta(days=7)
    with get_conn() as conn:
        users = conn.execute(
            """SELECT count(*) AS total,
                      count(*) FILTER (WHERE active) AS active,
                      count(*) FILTER (WHERE role = 'admin') AS admins,
                      count(*) FILTER (WHERE created_at >= %s) AS new_30d
               FROM users""",
            (start,),
        ).fetchone()
        usage = conn.execute(
            """SELECT (SELECT count(*) FROM chat_sessions) AS conversations,
                      count(*) FILTER (WHERE m.sender = 'user') AS questions,
                      count(*) FILTER (WHERE m.sender = 'user' AND m.created_at >= %s) AS questions_7d,
                      count(DISTINCT s.user_id) FILTER (WHERE m.sender = 'user' AND m.created_at >= %s) AS active_users_7d
               FROM chat_messages m JOIN chat_sessions s ON s.id = m.session_id""",
            (week, week),
        ).fetchone()
        days = conn.execute(
            """SELECT (m.created_at AT TIME ZONE %s)::date AS day,
                      count(*) AS messages, count(DISTINCT s.user_id) AS users
               FROM chat_messages m JOIN chat_sessions s ON s.id = m.session_id
               WHERE m.sender = 'user' AND m.created_at >= %s GROUP BY 1""",
            (tz, start),
        ).fetchall()
        quizzes = conn.execute(
            f"""SELECT count(*) AS started,
                       count(*) FILTER (WHERE completed_at IS NOT NULL) AS completed,
                       avg({QUIZ_PCT}) FILTER (WHERE completed_at IS NOT NULL) AS avg_pct
                FROM quizzes"""
        ).fetchone()
        topics = conn.execute(
            f"""SELECT t.id, t.name,
                       (SELECT count(*) FROM documents d WHERE d.topic_id = t.id) AS documents,
                       (SELECT count(*) FROM document_chunks c WHERE c.topic_id = t.id) AS chunks,
                       coalesce(q.attempts, 0) AS quiz_attempts, q.avg_pct
                FROM topics t
                LEFT JOIN (
                    SELECT topic_id, count(*) AS attempts, avg({QUIZ_PCT}) AS avg_pct
                    FROM quizzes WHERE completed_at IS NOT NULL AND topic_id IS NOT NULL GROUP BY topic_id
                ) q ON q.topic_id = t.id
                ORDER BY t.name"""
        ).fetchall()
        sources = conn.execute(
            """SELECT src AS title, count(*) AS citations
               FROM chat_messages m, jsonb_array_elements_text(m.sources) AS src
               WHERE m.sender = 'assistant' AND m.created_at >= %s
               GROUP BY src ORDER BY count(*) DESC, src LIMIT 5""",
            (start,),
        ).fetchall()

    activity = _fill_days(today, {r["day"]: r for r in days}, ("messages", "users"))
    return {
        "users": users,
        "usage": usage,
        "activity": activity,
        "quizzes": {"started": quizzes["started"], "completed": quizzes["completed"], "avg_pct": _pct(quizzes["avg_pct"])},
        "topics": [{**t, "avg_pct": _pct(t["avg_pct"])} for t in topics],
        "top_sources": sources,
    }
