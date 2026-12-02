from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.routers.admin_experiences import router as admin_experiences_router
from app.routers.auth import router as auth_router
from app.routers.scanner import router as scanner_router

settings = get_settings()

app = FastAPI(
    title="AR Photo Frame API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=r"^https://([a-zA-Z0-9-]+\.)*vercel\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(admin_experiences_router)
app.include_router(scanner_router)


@app.get("/api/v1/health")
def health_check():
    return {"status": "ok"}
