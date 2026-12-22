import re
import unicodedata
from difflib import SequenceMatcher

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Book


ROMANIZED_TOPIC_ALIASES = {
    "academic": [
        ["engineering mathematics", "engineering ganita", "engineering ganitham", "engineering ganitam", "poriyiyal kanitham"],
        ["discrete structures", "vivikta rachane", "viviktha nirmanalu", "thanitha kattamaippu"],
        ["physics for engineers", "bhauthiki", "bhoutika shastram", "iyarpiyal", "bhauthashastra"],
        ["organic chemistry", "karbanik rasayan", "sendriya rasayana", "karima vediyiyal"],
        ["data structures", "data rachane", "data nirmanalu", "tharavu kattamaippu"],
        ["algorithms", "kalan vidhiyan", "algorithamulu", "vazhimuraigal", "kramavali"],
        ["digital electronics", "digital electronics", "minnanuviyal"],
        ["signals and systems", "sanket systems", "signals systems", "signalgal amaippugal"],
        ["database systems", "database pranali", "database vyavasthalu", "database amaippugal"],
        ["operating systems", "operating system", "iyakka muraimai", "operating sistam"],
        ["machine learning basics", "machine learning mool", "machine learning moolalu", "yantra kalike"],
        ["microeconomics", "sukshma arthashastra", "micro economics", "nun poruliyal"],
    ],
    "novels": [
        ["whispers of monsoon", "monsoon fusfusahat", "vanakalam gusagusalu", "mazha rahasyam", "malegala gusugusu"],
        ["river of silence", "khamoshi nadi", "nishabda nadi", "amaithi aaru"],
        ["midnight mango tree", "mango tree", "mamidi chettu", "mamaram", "mavina mara"],
        ["letters from chennai", "chennai letters", "chennai nunchi lekhalu", "chennai patragalu"],
        ["last platform", "akhiri platform", "chivari platform", "kadasi medai"],
        ["house by coconut grove", "coconut house", "kobbari thota illu", "thennai thoppu veedu"],
        ["paper boats", "kagaz nav", "kagithapu padavalu", "kagitha padagu"],
        ["long summer road", "summer road", "vesavi dari", "kodai salai"],
        ["city of rain", "rain city", "varshala nagaram", "mazhai nagaram"],
        ["under the banyan", "banyan", "marri chettu kinda", "aalamaram keezh"],
        ["starlit courtyard", "stars courtyard", "nakshatra mungita", "nakshatra angana"],
        ["distant lantern", "door ki lalten", "doorapu deepam", "doorada deepa"],
    ],
    "comics": [
        ["rocket monkey", "rocket bandar", "rocket koti", "rocket kurangu"],
        ["captain coconut", "captain nariyal", "captain kobbari", "captain thengai"],
        ["turbo tiger", "turbo bagh", "turbo puli", "turbo huli"],
        ["metro mystics", "metro jadugar", "metro mantrikulu", "metro mayavar"],
        ["pixel pirates", "pixel daku", "pixel dongalu", "pixel kadarkollai"],
        ["robo rani", "robot rani"],
        ["ninja idli"],
        ["chai force", "tea force", "chaha pade", "chaya sena"],
        ["giga grandma", "giga dadi", "giga ammamma", "giga ajji"],
        ["campus crusaders", "campus warriors", "campus veerulu"],
        ["code kid", "code baccha", "code pilladu", "code magu"],
        ["jungle jetpack", "adavi jetpack", "kaadu jetpack"],
    ],
    "general": [
        ["mindful mornings", "sachet morning", "manasara udayalu", "jagruta beligge"],
        ["healthy habits", "swasth aadat", "arogyakara alavatlu", "arokkiya pazhakkam"],
        ["travel india", "bharat yatra", "india payanam", "bharata pravasa"],
        ["learn public speaking", "public speaking", "pothu pechu", "sarvajanik bhashan"],
        ["personal finance", "vyaktigat vitt", "vyaktigata hanakasu", "thanippatta nidhi"],
        ["productivity manual", "utpadakata guide", "productivity kaippidi"],
        ["home gardening", "ghar bagwani", "inti thotapani", "mane thotagarike"],
        ["yoga for daily life", "daily yoga", "dinacharya yoga"],
        ["kitchen stories", "rasoi kahani", "vantinti kathalu", "adukkala kathakal"],
        ["art of focus", "dhyan kala", "ekagrata kale", "shraddha kala"],
        ["small business guide", "laghu vyapar", "chinna business", "sanna vyapara"],
        ["digital literacy", "digital saksharta", "digital aksharasya", "digital elutharivu"],
    ],
}

VOLUME_ALIASES = [
    "vol",
    "volume",
    "bhag",
    "bhaag",
    "sampuṭi",
    "samputi",
    "samputa",
    "sampuṭa",
    "thoguthi",
    "thokuthi",
    "toguthi",
    "bagam",
    "bhagam",
]


def normalize_book_text(value: str) -> str:
    normalized = unicodedata.normalize("NFC", value or "").casefold()
    normalized = re.sub(r"[\u200c\u200d]", "", normalized)
    normalized = re.sub(r"[^\w\s]", " ", normalized, flags=re.UNICODE)
    normalized = re.sub(r"\s+", " ", normalized).strip()
    return normalized


def _generated_book_alias_text(book: Book) -> str:
    match = re.search(r"(\d+)\s*$", book.title or "")
    if not match:
        return ""

    aliases = ROMANIZED_TOPIC_ALIASES.get(book.category.value)
    if not aliases:
        return ""

    title_number = int(match.group(1))
    topic_aliases = aliases[(title_number - 1) % len(aliases)]
    return normalize_book_text(
        " ".join(
            [
                book.language,
                book.category.value,
                str(title_number),
                f"{title_number:03d}",
                *VOLUME_ALIASES,
                *topic_aliases,
            ]
        )
    )


def _searchable_book_text(book: Book) -> str:
    return " ".join(
        [
            normalize_book_text(book.title),
            normalize_book_text(book.author),
            _generated_book_alias_text(book),
        ]
    )


def _token_similarity(left: str, right: str) -> float:
    if not left or not right:
        return 0.0
    if left == right:
        return 1.0
    return SequenceMatcher(None, left, right).ratio()


def _book_match_score(normalized_query: str, searchable_text: str) -> float:
    if not normalized_query or not searchable_text:
        return 0.0

    if normalized_query in searchable_text:
      return 1.0

    query_tokens = normalized_query.split()
    searchable_tokens = searchable_text.split()
    if not query_tokens or not searchable_tokens:
        return 0.0

    token_scores: list[float] = []
    for query_token in query_tokens:
        best_score = max(_token_similarity(query_token, token) for token in searchable_tokens)
        token_scores.append(best_score)

    phrase_score = max(
        SequenceMatcher(None, normalized_query, " ".join(searchable_tokens[index:index + len(query_tokens)])).ratio()
        for index in range(max(1, len(searchable_tokens) - len(query_tokens) + 1))
    )

    return max(sum(token_scores) / len(token_scores), phrase_score)


def search_books(
    db: Session,
    category: str | None = None,
    q: str | None = None,
    include_out_of_stock: bool = False,
    language: str | None = None,
) -> list[Book]:
    stmt = select(Book)
    if not include_out_of_stock:
        stmt = stmt.where(Book.stock_count > 0)
    if category:
        stmt = stmt.where(Book.category == category)
    if language:
        stmt = stmt.where(Book.language == language)

    if q:
        like_term = f"%{q}%"
        exact_stmt = stmt.where(Book.title.ilike(like_term) | Book.author.ilike(like_term))
        exact_matches = db.execute(exact_stmt).scalars().all()
        if exact_matches:
            return exact_matches

        normalized_query = normalize_book_text(q)
        if not normalized_query:
            return []
        candidates = db.execute(stmt).scalars().all()
        direct_matches = [
            book for book in candidates
            if normalized_query in _searchable_book_text(book)
            or all(token in _searchable_book_text(book) for token in normalized_query.split())
        ]
        if direct_matches:
            return direct_matches

        scored_matches = [
            (book, _book_match_score(normalized_query, _searchable_book_text(book)))
            for book in candidates
        ]
        strong_matches = [book for book, score in scored_matches if score >= 0.74]
        if strong_matches:
            return strong_matches
        best_match = max(scored_matches, key=lambda item: item[1], default=None)
        if best_match and best_match[1] >= 0.6:
            return [best_match[0]]
        return []

    return db.execute(stmt).scalars().all()
