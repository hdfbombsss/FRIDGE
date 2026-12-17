FROM node:24-bookworm-slim AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/index.html ./
COPY frontend/src ./src
RUN npm run build

FROM python:3.13-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt \
    && adduser --system --group --no-create-home fridge
COPY fridge ./fridge
COPY --from=frontend /app/frontend/dist ./frontend/dist
USER fridge
EXPOSE 8000
CMD ["sh", "-c", "flask --app fridge seed && exec gunicorn --no-control-socket --bind 0.0.0.0:${PORT:-8000} --workers 2 --access-logfile - 'fridge:create_app()'"]
