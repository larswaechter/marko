# marko

A chatbot for your own markdown docs. The model searches and reads them with [headingway](https://github.com/larswaechter/headingway), shows each step, and links every source so you can check it.

It runs in Docker and works with OpenAI or with local models in Ollama.

## Quick start

You need [Docker](https://docs.docker.com/get-started/get-docker/) and an OpenAI API key, or [Ollama](#use-ollama).

```sh
git clone https://github.com/larswaechter/marko.git
cd marko
cp .env.example .env   # then add your OPENAI_API_KEY
docker compose up --build
```

Open <http://localhost:8080>. The sample docs are about Kalvesta, an invented company that sells greenhouse sensors. Try:

- How many sensors can one hub handle?
- Which plans include the Pollenstack connector, and what does the cheapest of them cost?
- What does error BL-307 mean?

## Use your own docs

Set the folder in `.env` and start the app again:

```sh
DOCS_DIR=/path/to/your/docs
```

marko reads the `.md` files in this folder and its subfolders, and never changes them. After editing a file, click **Reload docs**: only new and changed files are indexed again.

## Use Ollama

Install [Ollama](https://ollama.com) on your computer, not in Docker, so it can use the GPU. Then download the models:

```sh
ollama pull qwen3:8b
ollama pull bge-m3
```

Set `PROVIDER=ollama` in `.env` and start the app again. Answers take longer than with OpenAI, depending on your hardware.

On Linux, Ollama must also accept connections from Docker: start it with `OLLAMA_HOST=0.0.0.0`, and make sure your firewall blocks port 11434 from outside.

## How it works

| File | What it does |
|---|---|
| `app/chat.py` | The agent loop: the model calls headingway's tools until it can answer |
| `app/sources.py` | Links citations and finds the text of a section |
| `app/main.py` | The web server |
| `app/settings.py` | OpenAI or Ollama |
| `frontend/` | The page: React, TypeScript and Tailwind CSS, built with Vite |

The search index is a SQLite file in a Docker volume, so a restart does not index everything again. Changing the embedding model does.

## Good to know

- **Local use only.** There is no login, so do not put it on the internet as it is.
- **What leaves your computer:** with OpenAI, the text of your docs (to index them), your questions and the sections the model reads. With Ollama, nothing.
- **Answers can be wrong,** even with a source. Click it to check.
- **Sources must be found again for each question.** If a follow-up answer cites a section only an earlier answer looked up, it shows "source not found".

## Development

The server, on port 8080:

```sh
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
PROVIDER=ollama uvicorn app.main:app --reload --port 8080
```

The page, in a second terminal. Open the address it prints; requests go on to the server:

```sh
cd frontend
npm install
npm run dev
```

Checks:

```sh
pytest
ruff check . && ruff format --check .
cd frontend && npm run build
```

## License

[MIT](LICENSE)
