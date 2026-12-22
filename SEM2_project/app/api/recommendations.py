from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas import BookRead
from app.services.recommendation_service import RecommendationService

router = APIRouter(prefix="/recommendations", tags=["recommendations"])


@router.get("/{user_id}", response_model=list[BookRead])
def get_recommendations(user_id: int, db: Session = Depends(get_db)):
    return RecommendationService.recommend_for_user(db=db, user_id=user_id, limit=5)
