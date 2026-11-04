from fastapi import FastAPI

from .routers import admin, auth, chat, quizzes, stats, topics

app = FastAPI(title="Tutor Socrático FP", docs_url="/api/docs", openapi_url="/api/openapi.json")

for r in (auth.router, topics.router, chat.router, quizzes.router, stats.router, admin.router):
    app.include_router(r, prefix="/api")


@app.get("/api/health")
def health():
    return {"status": "ok"}
