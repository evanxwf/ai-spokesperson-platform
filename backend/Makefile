.PHONY: up down dev worker migrate mm test

up:
	docker compose up -d

down:
	docker compose down

dev:
	uvicorn app.main:app --reload --host 0.0.0.0 --port 18889

worker:
	celery -A celery_worker.celery_app worker -Q llm,tts,avatar,compute -l info

migrate:
	alembic upgrade head

mm:
	alembic revision --autogenerate -m "$(msg)"

test:
	pytest tests/ -v
