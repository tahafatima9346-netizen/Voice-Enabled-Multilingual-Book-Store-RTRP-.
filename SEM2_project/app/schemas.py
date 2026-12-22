from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field

from app.models import BookCategory, TransactionType


class UserCreate(BaseModel):
    name: str
    email: str
    preferred_language: str = "en"


class UserRead(BaseModel):
    id: int
    name: str
    email: str
    preferred_language: str

    class Config:
        from_attributes = True


class BookBase(BaseModel):
    title: str
    author: str
    language: str
    category: BookCategory
    price_buy: Decimal
    price_rent: Decimal
    stock_count: int = Field(ge=0)


class BookCreate(BookBase):
    pass


class BookRead(BookBase):
    id: int

    class Config:
        from_attributes = True


class TransactionCreate(BaseModel):
    user_id: int
    book_id: int
    action: TransactionType


class TransactionRead(BaseModel):
    id: int
    user_id: int
    book_id: int
    action: TransactionType
    amount: Decimal
    status: str

    class Config:
        from_attributes = True


class VoiceCommandRequest(BaseModel):
    user_id: int
    language: Literal["en", "hi"]
    command_text: str = Field(min_length=2, max_length=250)


class VoiceCommandResponse(BaseModel):
    intent: str
    normalized_query: str
    result_count: int
    book_available: bool
    matched_book_title: str | None = None
    message: str
