FROM node:22-bookworm-slim AS frontend
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html styles.css ./
COPY src ./src
RUN VITE_API_BASE_URL=/api/v1 VITE_USE_MOCK_API=false npm run build

FROM python:3.13-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt \
    && adduser --system --group --no-create-home fridge
COPY fridge ./fridge
COPY --from=frontend /app/dist ./dist
USER fridge
EXPOSE 5000
CMD ["sh", "-c", "flask --app fridge seed && exec gunicorn --no-control-socket --bind 0.0.0.0:${PORT:-5000} --workers 2 --access-logfile - 'fridge:create_app()'"]
