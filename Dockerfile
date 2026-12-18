FROM python:3.13-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt \
    && adduser --system --group --no-create-home fridge
COPY fridge ./fridge
USER fridge
EXPOSE 5000
CMD ["sh", "-c", "flask --app fridge seed && exec gunicorn --no-control-socket --bind 0.0.0.0:${PORT:-5000} --workers 2 --access-logfile - 'fridge:create_app()'"]
