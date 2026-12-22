from collections import Counter

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Book, SearchHistory


class RecommendationService:
    MOOD_CATEGORY_WEIGHTS = {
        "happy": {"comics": 4, "general": 2, "novels": 1},
        "sad": {"novels": 4, "general": 2, "comics": 1},
        "calm": {"general": 4, "novels": 2, "academic": 1},
        "focused": {"academic": 5, "general": 2, "novels": 1},
        "neutral": {"general": 2, "novels": 1, "academic": 1, "comics": 1},
    }

    MOOD_KEYWORDS = {
        "happy": {"fun", "joy", "laugh", "adventure", "comic", "inspire"},
        "sad": {"comfort", "hope", "healing", "story", "journey", "heart"},
        "calm": {"peace", "mindful", "quiet", "reflect", "gentle", "wisdom"},
        "focused": {"engineering", "math", "science", "study", "guide", "exam"},
    }

    @staticmethod
    def recommend_for_user(db: Session, user_id: int, limit: int = 5) -> list[Book]:
        searches = db.execute(
            select(SearchHistory)
            .where(SearchHistory.user_id == user_id)
            .order_by(SearchHistory.created_at.desc())
        ).scalars().all()

        candidate_books = db.execute(select(Book)).scalars().all()
        if not candidate_books:
            return []

        if not searches:
            return RecommendationService._fallback_books(candidate_books, limit)

        keywords = Counter()
        for row in searches:
            for token in row.query_text.lower().split():
                if len(token) > 3:
                    keywords[token] += 1

        active_mood = RecommendationService._latest_mood(searches)
        scored = []
        for book in candidate_books:
            score = RecommendationService._mood_score(book, active_mood)
            title_tokens = set(book.title.lower().replace(".", "").split())
            author_tokens = set(book.author.lower().replace(".", "").split())
            for token, weight in keywords.items():
                if token in title_tokens or token in author_tokens:
                    score += weight
            if book.stock_count > 0:
                score += 1
            scored.append((score, book))

        scored.sort(key=lambda item: (item[0], item[1].stock_count, item[1].id), reverse=True)
        top = [book for score, book in scored if score > 0][:limit]
        return top if top else RecommendationService._fallback_books(candidate_books, limit)

    @staticmethod
    def _latest_mood(searches: list[SearchHistory]) -> str:
        for row in searches:
            if row.mood_tag:
                return row.mood_tag.lower()
        return "neutral"

    @classmethod
    def _mood_score(cls, book: Book, mood: str) -> int:
        score = 0
        mood_category_weights = cls.MOOD_CATEGORY_WEIGHTS.get(mood, cls.MOOD_CATEGORY_WEIGHTS["neutral"])
        score += mood_category_weights.get(book.category.value, 0)

        tokens = set(f"{book.title} {book.author}".lower().replace(".", "").split())
        for keyword in cls.MOOD_KEYWORDS.get(mood, set()):
            if keyword in tokens:
                score += 2
        return score

    @staticmethod
    def _fallback_books(candidate_books: list[Book], limit: int) -> list[Book]:
        ranked = sorted(candidate_books, key=lambda book: (book.stock_count, book.id), reverse=True)
        return ranked[:limit]
