<div align="center">

# marko

**Chat with your markdown docs**

Ask a question, watch the model search your docs, and check every source it used.

[Quick start](#quick-start) · [Your own docs](#use-your-own-docs) · [Ollama](#use-ollama) · [How it works](#how-it-works)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshot-dark.png">
  <img src="assets/screenshot-light.png" alt="marko answers a question about two plans, with the searches it made and the cited section open beside the chat">
</picture>

</div>

> [!NOTE]
> marko is mainly a demo project for [headingway](https://github.com/larswaechter/headingway), a Python library that gives AI apps tools to search, browse and read markdown docs, and cite their sources. Use it to try headingway on your own docs, or as a starting point for your own app.

## Features

- **Agentic search:** the model decides what to search and read, and can search again with other words.
- **Visible steps:** see each search and the sections it found.
- **Sources you can check:** click a source to open its document beside the chat, with the cited section highlighted.
- **Agentic or classic RAG:** turn off "Let the model search by itself" in the settings to compare. marko then searches once with your question, and the model answers from the results.
- **Your choice of detail:** hide the steps or the sources in the settings at the top right.
- **Your own personality:** change marko's name, tone or language in the settings. The rules for searching and citing stay.
- **Several chats:** switch between them while the model works. They stay in your browser.
- **Your choice of model:** OpenAI, or local models in Ollama, so your docs stay on your computer.
- **One command to start:** everything except Ollama runs in Docker.

## Quick start

You need [Docker](https://docs.docker.com/get-started/get-docker/) and an OpenAI API key, or [Ollama](#use-ollama).

```sh
git clone https://github.com/larswaechter/marko.git
cd marko
cp .env.example .env   # then add your OPENAI_API_KEY
docker compose up --build
```

Open <http://localhost:8080>. The sample docs are the help center of Nuvora, an invented bank: [described below](#sample-docs). Try:

- Which plans include travel insurance, and what do they cost?
- How much money can I send right after getting a new phone?
- What does error NV-302 mean?

## Sample docs

[`docs/`](docs) is the help center of Nuvora, a bank that does not exist: 155 short articles, about 23,000 words. The plans, prices, limits and people are made up, so do not read it as financial advice.

| Folder | Articles | Topics |
|---|---|---|
| `account` | 18 | Statements, Nests (sub-accounts), joint and junior accounts, closing |
| `cards` | 18 | Ordering, PIN, limits, lost cards, virtual cards |
| `payments` | 16 | SEPA, instant and international transfers, direct debits |
| `security` | 13 | Login, new phones, scams, disputes |
| `investing` | 10 | Stocks, ETFs, crypto, fees |
| `business` | 9 | Business plans, team cards, invoices, API |
| `insurance` | 9 | Cover included in the plans, claims |
| `app`, `savings` | 8 each | Error codes, troubleshooting, interest |
| `de` | 8 | Some topics again, in German |
| `credit`, `getting-started`, `plans` | 6 each | Loans, opening an account, the four plans |
| `travel` | 5 | Card use abroad, eSIM, lounges |
| `legal`, `support` | 4 each | Price list, upcoming changes, contact, complaints |
| `cash` | 3 | ATMs and cash deposits |
| `archive`, `company` | 2 each | Outdated pages, facts about the bank |

Some things make it harder than a few tidy pages, as real help centers are:

- **Similar facts:** four plans, Sprout, Stem, Canopy and Summit, with their own fees and limits.
- **Answers split across pages:** the cost of cash abroad depends on the free withdrawals and on the currency fee.
- **Changes over time:** some prices change on 1 March 2027, and [`archive/`](docs/archive) has old ones that no longer apply.
- **Two languages:** ask in English or German.

Each article starts with frontmatter (`title`, `tags`, `lang`, and `status: archived` on old pages), which headingway can filter by. marko leaves out [archived pages](#use-your-own-docs) unless you ask for them.

## Use your own docs

Set the folder in `.env` and start the app again:

```ini
DOCS_DIR=/path/to/your/docs
```

marko reads the `.md` files in this folder and its subfolders, and never changes them. After editing a file, click **Reload docs**: only new and changed files are indexed again.

To archive an outdated page, add `status: archived` to the frontmatter at the top of the file and reload the docs:

```markdown
---
status: archived
---
# Old price list
```

The model then no longer finds the page, unless you turn on **Include archived pages** below the question. The switch only shows up when some of your docs are archived.

## Use Ollama

Install [Ollama](https://ollama.com) on your computer, not in Docker, so it can use the GPU. Then download the models:

```sh
ollama pull qwen3:8b
ollama pull bge-m3
```

Set `PROVIDER=ollama` in `.env` and start the app again. Answers take longer than with OpenAI, depending on your hardware.

On Linux, Ollama must also accept connections from Docker: start it with `OLLAMA_HOST=0.0.0.0`, and make sure your firewall blocks port 11434 from outside.

## How it works

```mermaid
flowchart LR
    Q[Question] --> M[Model]
    M -- "search, outline, read" --> H[headingway]
    H -- "matching sections" --> M
    M --> A[Answer with sources]
    D[Your markdown docs] --> H
```

The model calls headingway's tools in a loop until it can answer. That loop is the core of the app and fits in one small file, [`app/chat.py`](app/chat.py). Classic RAG, with headingway's `context()`, is in the same file.

| Path | What it does |
|---|---|
| [`app/chat.py`](app/chat.py) | The agent loop, classic RAG and marko's personality |
| [`app/sources.py`](app/sources.py) | Links citations and finds the cited section in its document |
| [`app/main.py`](app/main.py) | The web server, with FastAPI |
| [`app/settings.py`](app/settings.py) | OpenAI or Ollama |
| [`frontend/`](frontend) | The page, with React, TypeScript and Tailwind CSS |

The search index is a SQLite file in a Docker volume, so a restart does not index everything again. Changing the embedding model does.

## Good to know

- **Local use only.** There is no login, so do not put it on the internet as it is.
- **What leaves your computer:** with OpenAI, the text of your docs (to index them), your questions and the sections the model reads. With Ollama, nothing.
- **Answers can be wrong,** even with a source. Click it to check.
- **Follow-up answers may not search again.** They can cite a source that an earlier answer in the chat looked up.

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
