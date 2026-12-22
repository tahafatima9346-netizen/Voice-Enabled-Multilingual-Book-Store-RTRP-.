from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models import SearchHistory, User
from app.schemas import VoiceCommandRequest, VoiceCommandResponse
from app.services.book_search_service import search_books
from app.services.nlp_service import IntentParser
from app.services.recommendation_service import RecommendationService

router = APIRouter(prefix="/voice", tags=["voice"])

MOOD_KEYWORDS = {
    "happy": {"happy", "joy", "fun"},
    "sad": {"sad", "low", "upset"},
    "calm": {"calm", "relax", "peace"},
    "focused": {"focus", "study", "exam"},
}

LANGUAGE_NAMES = {
    "en": "English",
    "hi": "Hindi",
}


def build_voice_message(language: str, kind: str, **kwargs) -> str:
    messages = {
        "en": {
            "recommend_found": "Based on your mood '{mood}', I recommend '{title}' by {author}.",
            "recommend_missing": "I could not find a book recommendation right now.",
            "available": "The book '{query}' is available.",
            "out_of_stock": "The book '{query}' is in the catalog but currently out of stock.",
            "not_available": "The book '{query}' is not available.",
        },
        "hi": {
            "recommend_found": "Aapke mood '{mood}' ke hisaab se main '{title}' by {author} recommend karta hoon.",
            "recommend_missing": "Abhi main koi book recommendation nahi dhoond paaya.",
            "available": "Book '{query}' available hai.",
            "out_of_stock": "Book '{query}' catalog mein hai lekin abhi stock mein nahi hai.",
            "not_available": "Book '{query}' available nahi hai.",
        },
    }
    language_pack = messages.get(language, messages["en"])
    return language_pack[kind].format(**kwargs)


def detect_mood(text: str) -> str:
    tokens = set(text.lower().split())
    for mood, words in MOOD_KEYWORDS.items():
        if tokens & words:
            return mood
    return "neutral"


@router.post("/command", response_model=VoiceCommandResponse)
def process_voice_command(payload: VoiceCommandRequest, db: Session = Depends(get_db)):
    parsed = IntentParser.parse(payload.command_text)
    mood = detect_mood(payload.command_text)

    user = db.execute(select(User).where(User.id == payload.user_id)).scalar_one_or_none()
    if user:
        db.add(
            SearchHistory(
                user_id=payload.user_id,
                query_text=parsed.query,
                detected_language=payload.language,
                mood_tag=mood,
            )
        )
        db.commit()

    if parsed.intent == "recommend":
        recommendations = RecommendationService.recommend_for_user(db=db, user_id=payload.user_id, limit=1)
        if recommendations:
            recommended_book = recommendations[0]
            message = build_voice_message(
                payload.language,
                "recommend_found",
                mood=mood,
                title=recommended_book.title,
                author=recommended_book.author,
            )
            return VoiceCommandResponse(
                intent=parsed.intent,
                normalized_query=parsed.query,
                result_count=1,
                book_available=recommended_book.stock_count > 0,
                matched_book_title=recommended_book.title,
                message=message,
            )

        return VoiceCommandResponse(
            intent=parsed.intent,
            normalized_query=parsed.query,
            result_count=0,
            book_available=False,
            matched_book_title=None,
            message=build_voice_message(payload.language, "recommend_missing"),
        )

    books = search_books(
        db=db,
        q=parsed.query,
        include_out_of_stock=True,
        language=LANGUAGE_NAMES.get(payload.language),
    )
    in_stock_books = [book for book in books if book.stock_count > 0]

    if in_stock_books:
        message = build_voice_message(payload.language, "available", query=parsed.query)
    elif books:
        message = build_voice_message(payload.language, "out_of_stock", query=parsed.query)
    else:
        message = build_voice_message(payload.language, "not_available", query=parsed.query)

    return VoiceCommandResponse(
        intent=parsed.intent,
        normalized_query=parsed.query,
        result_count=len(books),
        book_available=bool(in_stock_books),
        matched_book_title=books[0].title if books else None,
        message=message,
    )
