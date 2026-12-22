import random
import json
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError

from app.book_seed_data import AUTHORS, LANGUAGES, make_seed_title
from app.db.session import get_db
from app.models import Book, BookCategory
from app.schemas import BookCreate, BookRead
from app.services.book_search_service import search_books

router = APIRouter(prefix="/books", tags=["books"])
MANUAL_BOOKS_PATH = Path(__file__).resolve().parent.parent.parent / ".dist" / "data" / "manual_books.json"

TARGET_BOOKS_PER_LANGUAGE_CATEGORY = 100
SUPPORTED_BOOK_LANGUAGES = set(LANGUAGES)


def _ensure_manual_books_store() -> None:
    MANUAL_BOOKS_PATH.parent.mkdir(parents=True, exist_ok=True)
    if not MANUAL_BOOKS_PATH.exists():
        MANUAL_BOOKS_PATH.write_text("[]", encoding="utf-8")


def _load_manual_books() -> list[dict]:
    _ensure_manual_books_store()
    try:
        return json.loads(MANUAL_BOOKS_PATH.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return []


def _save_manual_books(items: list[dict]) -> None:
    _ensure_manual_books_store()
    MANUAL_BOOKS_PATH.write_text(json.dumps(items, indent=2), encoding="utf-8")


def _serialize_manual_book(book_id: int, payload: BookCreate) -> dict:
    return {
        "id": book_id,
        "title": payload.title,
        "author": payload.author,
        "language": payload.language,
        "category": payload.category.value if isinstance(payload.category, BookCategory) else str(payload.category),
        "price_buy": float(payload.price_buy),
        "price_rent": float(payload.price_rent),
        "stock_count": payload.stock_count,
    }


def _filter_manual_books(items: list[dict], category: str | None, q: str | None) -> list[dict]:
    filtered = [
        item
        for item in items
        if item.get("stock_count", 0) > 0 and item.get("language") in SUPPORTED_BOOK_LANGUAGES
    ]
    if category:
        filtered = [item for item in filtered if item["category"] == category]
    if q:
        like_term = q.lower()
        filtered = [
            item for item in filtered
            if like_term in item["title"].lower() or like_term in item["author"].lower()
        ]
    return filtered


def _delete_manual_book(book_id: int) -> dict | None:
    manual_books = _load_manual_books()
    remaining_books = [item for item in manual_books if item["id"] != book_id]
    if len(remaining_books) == len(manual_books):
        return None
    deleted_book = next(item for item in manual_books if item["id"] == book_id)
    _save_manual_books(remaining_books)
    return deleted_book


def build_book(category: BookCategory, language: str, index: int) -> Book:
    author = random.choice(AUTHORS)

    if category == BookCategory.academic:
        buy, rent = random.randint(350, 1200), random.randint(70, 220)
    elif category == BookCategory.novels:
        buy, rent = random.randint(180, 520), random.randint(35, 120)
    elif category == BookCategory.comics:
        buy, rent = random.randint(120, 360), random.randint(25, 90)
    else:
        buy, rent = random.randint(150, 600), random.randint(30, 140)

    return Book(
        title=make_seed_title(category.value, language, index),
        author=author,
        language=language,
        category=category,
        price_buy=buy,
        price_rent=rent,
        stock_count=random.randint(3, 40),
    )


def ensure_books_seeded(db: Session) -> None:
    db.execute(delete(Book).where(~Book.language.in_(LANGUAGES)))

    categories = [
        BookCategory.academic,
        BookCategory.comics,
        BookCategory.general,
        BookCategory.novels,
    ]

    for category in categories:
        for language in LANGUAGES:
            available_count = db.execute(
                select(func.count(Book.id)).where(
                    Book.category == category,
                    Book.language == language,
                    Book.stock_count > 0,
                )
            ).scalar_one()
            missing = TARGET_BOOKS_PER_LANGUAGE_CATEGORY - available_count
            if missing <= 0:
                continue

            total_count = db.execute(
                select(func.count(Book.id)).where(
                    Book.category == category,
                    Book.language == language,
                )
            ).scalar_one()
            start_index = total_count + 1
            db.add_all(
                [
                    build_book(category, language, start_index + offset)
                    for offset in range(missing)
                ]
            )

    db.commit()


@router.post("", response_model=BookRead)
def create_book(payload: BookCreate, db: Session = Depends(get_db)):
    if payload.language not in SUPPORTED_BOOK_LANGUAGES:
        raise HTTPException(status_code=400, detail="Only English and Hindi books are allowed")

    book = Book(**payload.model_dump())
    try:
        db.add(book)
        db.commit()
        db.refresh(book)
        return book
    except SQLAlchemyError:
        db.rollback()
        manual_books = _load_manual_books()
        next_id = max((item["id"] for item in manual_books), default=100000) + 1
        manual_book = _serialize_manual_book(next_id, payload)
        manual_books.append(manual_book)
        _save_manual_books(manual_books)
        return manual_book


@router.get("", response_model=list[BookRead])
def list_books(
    category: str | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    db_books = []
    try:
        ensure_books_seeded(db)
        db_books = search_books(db=db, category=category, q=q)
    except SQLAlchemyError:
        db.rollback()

    manual_books = _filter_manual_books(_load_manual_books(), category, q)
    return db_books + manual_books


@router.delete("/{book_id}")
def delete_book(book_id: int, db: Session = Depends(get_db)):
    try:
        book = db.execute(select(Book).where(Book.id == book_id)).scalar_one_or_none()
        if book:
            title = book.title
            db.delete(book)
            db.commit()
            return {"detail": f'Book "{title}" deleted successfully.', "id": book_id}
    except SQLAlchemyError:
        db.rollback()

    manual_book = _delete_manual_book(book_id)
    if manual_book:
        return {"detail": f'Book "{manual_book["title"]}" deleted successfully.', "id": book_id}

    raise HTTPException(status_code=404, detail="Book not found")
