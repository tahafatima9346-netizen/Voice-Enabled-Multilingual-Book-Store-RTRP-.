from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pathlib import Path
from sqlalchemy import select
from app.api.books import ensure_books_seeded, router as books_router
from app.api.dashboard import router as dashboard_router
from app.api.notifications import router as notifications_router
from app.api.recommendations import router as recommendations_router
from app.api.transactions import router as transactions_router
from app.api.users import router as users_router
from app.api.voice import router as voice_router
from app.config import settings
from app.db.session import SessionLocal
from app.db.session import Base, engine
from app.models import User
app = FastAPI(title=settings.app_name)
BASE_DIR = Path(__file__).resolve().parent.parent
STATIC_DIR = BASE_DIR / "static"
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)
    seed_initial_data()
def seed_initial_data():
    db = SessionLocal()
    try:
        has_users = db.execute(select(User.id).limit(1)).first() is not None
        if not has_users:
            db.add_all(
                [
                    User(name="Rahul Kumar", email="rahul@example.com", preferred_language="hi"),
                    User(name="Sravani Reddy", email="sravani@example.com", preferred_language="hi"),
                ]
            )
        ensure_books_seeded(db)
        db.commit()
    finally:
        db.close()
@app.get("/health")
def health():
    return {"status": "ok", "service": settings.app_name}
@app.get("/")
def root():
    return FileResponse(STATIC_DIR / "index.html")
@app.get("/register")
def register_page():
    return FileResponse(STATIC_DIR / "register.html")
@app.get("/login")
def login_page():
    return FileResponse(STATIC_DIR / "login.html")
@app.get("/catalog")
def catalog_page():
    return FileResponse(STATIC_DIR / "catalog.html")
@app.get("/cart")
def cart_page():
    return FileResponse(STATIC_DIR / "cart.html")
@app.get("/add-book")
def add_book_page():
    return FileResponse(STATIC_DIR / "add-book.html")
@app.get("/buy-rent")
def buy_rent_page():
    return FileResponse(STATIC_DIR / "buy-rent.html")
@app.get("/sell")
def sell_page():
    return FileResponse(STATIC_DIR / "sell.html")
@app.get("/notifications")
def notifications_page():
    return FileResponse(STATIC_DIR / "notifications.html")
app.include_router(books_router)
app.include_router(dashboard_router)
app.include_router(users_router)
app.include_router(transactions_router)
app.include_router(voice_router)
app.include_router(recommendations_router)
app.include_router(notifications_router)
