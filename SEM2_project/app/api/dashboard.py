from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models import Book

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/summary")
def summary(db: Session = Depends(get_db)):
    total_books = db.execute(select(func.count(Book.id))).scalar_one()
    total_stock = db.execute(select(func.coalesce(func.sum(Book.stock_count), 0))).scalar_one()

    rows = db.execute(
        select(Book.category, func.count(Book.id), func.coalesce(func.sum(Book.stock_count), 0))
        .group_by(Book.category)
        .order_by(Book.category)
    ).all()

    by_category = [
        {
            "category": str(category),
            "titles": int(titles),
            "stock": int(stock),
        }
        for category, titles, stock in rows
    ]

    return {
        "total_titles": int(total_books),
        "total_stock": int(total_stock),
        "categories": by_category,
    }
