import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from sqlalchemy import select

from app.book_seed_data import LANGUAGES, make_seed_title
from app.db.session import SessionLocal
from app.models import Book, BookCategory


def main() -> None:
    db = SessionLocal()
    try:
        updated = 0
        for category in BookCategory:
            for language in LANGUAGES:
                books = db.execute(
                    select(Book)
                    .where(
                        Book.category == category,
                        Book.language == language,
                        Book.stock_count > 0,
                    )
                    .order_by(Book.id)
                ).scalars().all()

                for index, book in enumerate(books, start=1):
                    book.title = make_seed_title(category.value, language, index)
                    updated += 1

        db.commit()
        print(f"Updated {updated} available book titles.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
