# Voice-Enabled Multilingual Book Store (Python + MySQL)

## What We Are Building
This project is a backend-first implementation of a **Voice-Enabled Book Store** where users can:
- Search books with multilingual voice/text commands
- Buy, rent, and sell books
- Receive recommendations
- Get notification-ready events

Target languages (phase-1): **English, Hindi, Telugu, Tamil, Kannada, Malayalam**.

## Technology Stack (Why These)
- **Python 3.11+**: Fast development for AI/NLP and APIs
- **FastAPI**: Clean, high-performance REST APIs
- **MySQL**: Persistent relational store for books, users, transactions
- **SQLAlchemy + Alembic-ready structure**: ORM + migration-friendly project layout
- **Pydantic**: Strong request/response validation
- **SpeechRecognition / Whisper-ready service hooks**: Voice processing integration path
- **Rule-based NLP (starter) + upgrade path to transformer models**: Reliable first release with future AI expansion

## Current Implementation Scope
- Project scaffold with modular architecture
- MySQL-backed data models
- API endpoints for catalog and transactions
- Voice command endpoint (text command now, speech adapter ready)
- Simple recommendation logic (based on category and search history)

## Quick Start
1. Create virtual environment:
   ```powershell
   python -m venv .venv
   .\\.venv\\Scripts\\Activate.ps1
   ```
2. Install dependencies:
   ```powershell
   pip install -r requirements.txt
   ```
3. Configure environment:
   ```powershell
   copy .env.example .env
   ```
4. By default the app runs with local SQLite using `DATABASE_URL=sqlite:///./voice_book_store.db`.
5. Optional: switch to MySQL by replacing `DATABASE_URL` with your MySQL URL and creating the schema:
   ```powershell
   mysql -u root -p < sql/schema.sql
   ```
6. Run API:
   ```powershell
   uvicorn app.main:app --reload
   ```
7. Open docs:
   - `http://127.0.0.1:8000/docs`

## Phase-2 Next
- Real speech-to-text pipeline with noise handling
- NLP intent classifier for multilingual sentence variations
- Recommendation model with user behavior scoring
- Email notifications and offline sync layer
