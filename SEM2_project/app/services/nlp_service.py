from dataclasses import dataclass


SUPPORTED_LANGUAGES = {"en", "hi"}


@dataclass
class ParsedIntent:
    intent: str
    query: str


class IntentParser:
    # ASCII transliteration keywords for broad multilingual matching.
    recommend_keywords = {
        "recommend",
        "suggest",
        "suggestion",
        "recommendation",
        "show",
        "find",
    }
    buy_keywords = {
        "buy",
        "purchase",
        "kharid",
        "konu",
        "vangu",
        "kharidi",
        "vanga",
    }
    rent_keywords = {
        "rent",
        "lease",
        "kiraya",
        "adde",
        "vadagai",
        "badige",
        "vataka",
    }
    sell_keywords = {
        "sell",
        "bech",
        "ammu",
        "virru",
        "marata",
        "vilkka",
    }

    @classmethod
    def parse(cls, command_text: str) -> ParsedIntent:
        text = command_text.strip().lower()
        raw_tokens = text.split()
        tokens = set(raw_tokens)

        if tokens & cls.recommend_keywords:
            return ParsedIntent(intent="recommend", query=cls._normalized_query(raw_tokens))
        if tokens & cls.buy_keywords:
            return ParsedIntent(intent="buy", query=cls._normalized_query(raw_tokens))
        if tokens & cls.rent_keywords:
            return ParsedIntent(intent="rent", query=cls._normalized_query(raw_tokens))
        if tokens & cls.sell_keywords:
            return ParsedIntent(intent="sell", query=cls._normalized_query(raw_tokens))
        return ParsedIntent(intent="search", query=cls._normalized_query(raw_tokens))

    @classmethod
    def _normalized_query(cls, tokens: list[str]) -> str:
        stop_words = cls.recommend_keywords | cls.buy_keywords | cls.rent_keywords | cls.sell_keywords | {
            "book",
            "books",
            "for",
            "me",
            "please",
            "a",
            "an",
            "the",
            "i",
            "want",
            "need",
            "looking",
            "look",
            "give",
            "tell",
            "something",
            "to",
            "read",
            "my",
            "am",
            "feel",
            "feeling",
            "today",
        }
        cleaned = [token for token in tokens if token not in stop_words]
        return " ".join(cleaned).strip() or "book"
