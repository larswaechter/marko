# Build the page
FROM node:24-slim AS frontend
WORKDIR /srv/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend .
RUN npm run build

# Run the server
FROM python:3.14-slim
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app app
COPY --from=frontend /srv/app/static app/static

# A normal user instead of root. It owns /index, where the volume is mounted.
RUN useradd --system marko && mkdir /index && chown marko /index
USER marko

ENV DOCS_DIR=/docs INDEX_PATH=/index/index.sqlite PYTHONUNBUFFERED=1
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
