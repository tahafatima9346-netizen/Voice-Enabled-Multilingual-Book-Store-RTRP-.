import argparse
import random
import sys
from pathlib import Path

import pymysql

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.config import settings
from app.book_seed_data import AUTHORS, LANGUAGES, make_seed_title


def build_book(category: str, language: str, index: int) -> tuple[str, str, str, str, float, float, int]:
    author = random.choice(AUTHORS)

    if category == "academic":
        buy, rent = random.randint(350, 1200), random.randint(70, 220)
    elif category == "novels":
        buy, rent = random.randint(180, 520), random.randint(35, 120)
    elif category == "comics":
        buy, rent = random.randint(120, 360), random.randint(25, 90)
    else:
        buy, rent = random.randint(150, 600), random.randint(30, 140)

    title = make_seed_title(category, language, index)
    stock = random.randint(3, 40)
    return (title, author, language, category, float(buy), float(rent), stock)


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed books into MySQL")
    parser.add_argument("--target-per-language-category", type=int, default=100, help="Available books to keep for each category and language")
    args = parser.parse_args()

    conn = pymysql.connect(
        host=settings.mysql_host,
        port=settings.mysql_port,
        user=settings.mysql_user,
        password=settings.mysql_password,
        database=settings.mysql_db,
        autocommit=False,
    )

    categories = ["academic", "novels", "comics", "general"]

    try:
        with conn.cursor() as cur:
            values = []
            for category in categories:
                for language in LANGUAGES:
                    cur.execute(
                        """
                        SELECT COUNT(*) FROM books
                        WHERE category = %s AND language = %s AND stock_count > 0
                        """,
                        (category, language),
                    )
                    available_count = int(cur.fetchone()[0])
                    missing = args.target_per_language_category - available_count
                    if missing <= 0:
                        continue

                    cur.execute(
                        """
                        SELECT COUNT(*) FROM books
                        WHERE category = %s AND language = %s
                        """,
                        (category, language),
                    )
                    total_count = int(cur.fetchone()[0])
                    start_index = total_count + 1
                    for offset in range(missing):
                        values.append(build_book(category, language, start_index + offset))

            if not values:
                print("No insert needed. Every category and language already has enough available books.")
                return

            print(f"Inserting {len(values)} books...")

            cur.executemany(
                """
                INSERT INTO books (title, author, language, category, price_buy, price_rent, stock_count)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                """,
                values,
            )
            conn.commit()

            cur.execute(
                """
                SELECT category, language, COUNT(*)
                FROM books
                WHERE stock_count > 0
                GROUP BY category, language
                ORDER BY category, language
                """
            )
            breakdown = cur.fetchall()
            print("Done. Available category/language totals:")
            for category, language, count in breakdown:
                print(f"- {category} / {language}: {count}")
    finally:
        conn.close()


if __name__ == "__main__":
    main()
