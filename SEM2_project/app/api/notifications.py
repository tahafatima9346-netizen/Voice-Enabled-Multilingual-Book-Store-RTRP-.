from datetime import datetime
import smtplib

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.db.session import get_db
from app.models import Book, Notification, SearchHistory, User
from app.services.recommendation_service import RecommendationService

router = APIRouter(prefix="/notifications", tags=["notifications"])


class NotificationCreate(BaseModel):
    user_id: int
    subject: str = Field(min_length=3, max_length=200)
    body: str = Field(min_length=5, max_length=2000)


class NotificationRead(BaseModel):
    id: int
    user_id: int
    subject: str
    body: str
    sent_at: datetime | None

    class Config:
        from_attributes = True


def _send_notification_email(target_email: str, subject: str, body: str) -> datetime | None:
    if not (settings.smtp_host and settings.smtp_user and settings.smtp_password and settings.smtp_from_email):
        return None

    with smtplib.SMTP(settings.smtp_host, settings.smtp_port) as server:
        server.starttls()
        server.login(settings.smtp_user, settings.smtp_password)
        server.sendmail(
            settings.smtp_from_email,
            [target_email],
            f"Subject: {subject}\n\n{body}",
        )
    return datetime.utcnow()


def _create_notification_if_new(
    db: Session,
    user: User,
    subject: str,
    body: str,
) -> Notification | None:
    existing = db.execute(
        select(Notification)
        .where(
            Notification.user_id == user.id,
            Notification.subject == subject,
            Notification.body == body,
        )
        .order_by(Notification.id.desc())
        .limit(1)
    ).scalar_one_or_none()
    if existing:
        return None

    sent_at = _send_notification_email(user.email, subject, body)
    row = Notification(
        user_id=user.id,
        subject=subject,
        body=body,
        sent_at=sent_at,
    )
    db.add(row)
    db.flush()
    return row


@router.get("/{user_id}", response_model=list[NotificationRead])
def list_notifications(user_id: int, db: Session = Depends(get_db)):
    return db.execute(
        select(Notification).where(Notification.user_id == user_id).order_by(Notification.id.desc())
    ).scalars().all()


@router.post("/send", response_model=NotificationRead)
def create_notification(payload: NotificationCreate, db: Session = Depends(get_db)):
    user = db.execute(select(User).where(User.id == payload.user_id)).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    sent_at = _send_notification_email(user.email, payload.subject, payload.body)
    row = Notification(user_id=payload.user_id, subject=payload.subject, body=payload.body, sent_at=sent_at)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


@router.post("/generate/{user_id}", response_model=list[NotificationRead])
def generate_notifications(user_id: int, db: Session = Depends(get_db)):
    user = db.execute(select(User).where(User.id == user_id)).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    created_notifications: list[Notification] = []

    recommendations = RecommendationService.recommend_for_user(db=db, user_id=user_id, limit=3)
    if recommendations:
        recommendation_titles = ", ".join(f'"{book.title}"' for book in recommendations)
        recommendation_subject = "Recommended books for you"
        recommendation_body = f"Based on your recent activity, you may like: {recommendation_titles}."
        row = _create_notification_if_new(db, user, recommendation_subject, recommendation_body)
        if row:
            created_notifications.append(row)

    searches = db.execute(
        select(SearchHistory)
        .where(SearchHistory.user_id == user_id)
        .order_by(SearchHistory.created_at.desc())
        .limit(15)
    ).scalars().all()

    preferred_keywords = set()
    for item in searches:
        preferred_keywords.update(token for token in item.query_text.lower().split() if len(token) >= 4)

    newest_books = db.execute(select(Book).where(Book.stock_count > 0).order_by(Book.created_at.desc()).limit(20)).scalars().all()
    if preferred_keywords:
        matched_new_books = [
            book for book in newest_books
            if any(keyword in f"{book.title} {book.author}".lower() for keyword in preferred_keywords)
        ]
    else:
        matched_new_books = newest_books

    new_arrivals = matched_new_books[:3]
    if new_arrivals:
        new_titles = ", ".join(f'"{book.title}"' for book in new_arrivals)
        arrivals_subject = "New books available for you"
        arrivals_body = f"New arrivals that match your activity: {new_titles}."
        row = _create_notification_if_new(db, user, arrivals_subject, arrivals_body)
        if row:
            created_notifications.append(row)

    db.commit()
    for row in created_notifications:
        db.refresh(row)
    return created_notifications
