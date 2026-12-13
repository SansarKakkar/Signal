from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import AsyncSessionLocal, get_db, init_db
from app.models import Contact, Conversation, Message, User
from app.routers.auth import router as auth_router
from app.routers.contacts import router as contacts_router
from app.routers.conversations import router as conversations_router
from app.routers.messages import router as messages_router
from app.routers.uploads import UPLOADS_DIR, router as uploads_router
from app.seed import seed_database


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize database tables and seed sample data on application startup."""
    await init_db()
    async with AsyncSessionLocal() as session:
        await seed_database(session)
    yield


app = FastAPI(title=settings.app_name, version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_origin_regex=settings.cors_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(contacts_router)
app.include_router(conversations_router)
app.include_router(messages_router)
app.include_router(uploads_router)

UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")


@app.get("/api/health")
async def health_check() -> dict[str, str]:
    """Simple liveness endpoint to verify the API server is running."""
    return {"status": "ok", "service": settings.app_name}


@app.get("/api/debug/seed-summary")
async def seed_summary(db: AsyncSession = Depends(get_db)) -> dict[str, int]:
    """Return row counts for core tables to verify database initialization and seeding."""
    users = await db.scalar(select(func.count()).select_from(User)) or 0
    contacts = await db.scalar(select(func.count()).select_from(Contact)) or 0
    conversations = await db.scalar(select(func.count()).select_from(Conversation)) or 0
    messages = await db.scalar(select(func.count()).select_from(Message)) or 0
    return {
        "users": users,
        "contacts": contacts,
        "conversations": conversations,
        "messages": messages,
    }
