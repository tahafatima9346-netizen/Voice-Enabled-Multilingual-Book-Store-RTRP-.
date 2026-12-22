from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models import Book, Transaction, TransactionType, User
from app.schemas import TransactionCreate, TransactionRead

router = APIRouter(prefix="/transactions", tags=["transactions"])


@router.post("", response_model=TransactionRead)
def create_transaction(payload: TransactionCreate, db: Session = Depends(get_db)):
    user = db.execute(select(User).where(User.id == payload.user_id)).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    book = db.execute(select(Book).where(Book.id == payload.book_id)).scalar_one_or_none()
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")

    if payload.action in {TransactionType.buy, TransactionType.rent} and book.stock_count <= 0:
        raise HTTPException(status_code=400, detail="Book is out of stock")

    amount = (
        Decimal(book.price_buy)
        if payload.action == TransactionType.buy
        else Decimal(book.price_rent)
        if payload.action == TransactionType.rent
        else Decimal(book.price_buy) * Decimal("0.50")
    )

    if payload.action in {TransactionType.buy, TransactionType.rent}:
        book.stock_count = 0
    elif payload.action == TransactionType.sell:
        book.stock_count += 1

    trx = Transaction(
        user_id=payload.user_id,
        book_id=payload.book_id,
        action=payload.action,
        amount=amount,
        status="completed",
    )
    db.add(trx)
    db.commit()
    db.refresh(trx)
    return trx
