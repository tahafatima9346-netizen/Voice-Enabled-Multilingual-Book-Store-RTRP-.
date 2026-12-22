# Architecture Plan (Phase-1)

## Product Goal
Build an inclusive bookstore platform where users can use multilingual voice/text commands to discover and transact on books (buy/rent/sell).

## Why Python First
- Strong ecosystem for speech + NLP + recommender systems
- Fast API development and clean modular structure
- Easy integration with MySQL and future ML services

## Core Components
1. API Layer (`FastAPI`)
- REST endpoints for books, users, voice commands, transactions, recommendations

2. Voice + NLP Layer
- Speech adapter boundary (`voice_service.py`) for Whisper/Vosk integration
- Intent parsing (`nlp_service.py`) with multilingual keyword support

3. Data Layer (`MySQL + SQLAlchemy`)
- Entities: users, books, transactions, search_history, notifications

4. Recommendation Layer
- Search-history-driven ranking over titles/authors (baseline)

## Offline + Online Direction
- Phase-1: Online-first API foundation
- Phase-2: Local action queue + sync process for offline transaction capture

## Security + Quality Direction
- Input validation with Pydantic
- DB transaction safety in write endpoints
- Event logging hooks ready for notification and analytics
