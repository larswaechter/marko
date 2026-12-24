"""The web app: serves the page, answers questions and shows the cited sections."""

import json
import threading
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

import openai
from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from headingway import Index
from pydantic import BaseModel, Field
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .chat import PERSONALITY, ask, ask_classic
from .settings import Settings
from .sources import find_source, link_citations

# Pages without a status are current.
CURRENT = {"status": {"not": "archived"}}
PAGE = Path(__file__).parent / "static"  # built from frontend/

settings = Settings.from_env()
index = Index(settings.docs_dir, index_path=settings.index_path, embedder=settings.embedder())
status = {"state": "indexing", "error": None}
refreshing = threading.Lock()


def refresh() -> None:
    """Index new and changed documents. The page shows ``status`` meanwhile."""
    if not refreshing.acquire(blocking=False):
        return
    try:
        status.update(state="indexing", error=None)
        if problem := settings.problem():
            raise ValueError(problem)
        report = index.refresh()
        for skipped in report.skipped:
            print(f"Skipped {skipped.name}: {skipped.reason}")
        if not index.info().documents:
            raise ValueError("No markdown files found. Check DOCS_DIR in .env.")
        status.update(state="ready")
    except Exception as exc:  # shown on the page; the user can fix it and reload the docs
        status.update(state="error", error=str(exc))
    finally:
        refreshing.release()


@asynccontextmanager
async def lifespan(app: FastAPI):
    threading.Thread(target=refresh, daemon=True).start()
    yield


app = FastAPI(title="marko", lifespan=lifespan)
# There is no login, so only answer requests made to this computer's own address.
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1"])


class Message(BaseModel):
    role: Literal["user", "assistant"]
    content: str
    cited: list[str] = []  # the sources marko found for this answer


class Question(BaseModel):
    question: str = Field(min_length=1, max_length=4000)
    history: list[Message] = []
    include_archived: bool = False
    agentic: bool = True  # False: classic RAG, one search before the answer
    # Fine for local use. In a public app, do not let the browser set a part of the prompt.
    personality: str = Field(PERSONALITY, max_length=2000)


@app.get("/api/status")
def get_status() -> dict:
    ready = status["state"] == "ready"
    documents = [s.document for s in index.sections() if s.level == 0] if ready else []
    has_archived = ready and "archived" in index.info().metadata.get("status", {})
    return {
        **status,
        "documents": documents,
        "has_archived": has_archived,
        "model": settings.chat_model,
        "personality": PERSONALITY,
    }


@app.post("/api/refresh", status_code=202)
def start_refresh() -> None:
    threading.Thread(target=refresh, daemon=True).start()


@app.get("/api/source")
def get_source(ref: str) -> dict:
    source = find_source(index, ref)
    if source is None:
        raise HTTPException(404, "This section does not exist.")
    return source


@app.post("/api/chat")
def chat(body: Question) -> StreamingResponse:
    """Streams one JSON object per line: steps, then the answer or an error.

    When the browser closes the connection, the model call is cancelled too.
    """
    if status["state"] != "ready":
        raise HTTPException(503, status["error"] or "The documents are still being indexed.")
    recent = body.history[-10:]
    history = [message.model_dump(include={"role", "content"}) for message in recent]
    earlier = {ref for message in recent for ref in message.cited}
    filters = None if body.include_archived else CURRENT
    return StreamingResponse(
        events(history, earlier, body, filters),
        media_type="application/x-ndjson",
    )


async def events(
    history: list[dict], earlier: set[str], body: Question, filters: dict | None
) -> AsyncIterator[str]:
    try:
        async with settings.client() as client:
            model = settings.chat_model
            answer = ask if body.agentic else ask_classic
            async for event in answer(
                client, model, index, history, body.question, filters, body.personality
            ):
                if event["type"] == "answer":
                    # A follow-up may cite a source it only knows from an earlier answer.
                    known = [r for r in event["unknown"] if r in earlier and find_source(index, r)]
                    event["cited"] += known
                    event["unknown"] = [r for r in event["unknown"] if r not in known]
                    event["markdown"] = link_citations(
                        event["text"], event["cited"], event["unknown"]
                    )
                yield json.dumps(event) + "\n"
    except openai.OpenAIError as exc:
        yield json.dumps({"type": "error", "message": explain(exc)}) + "\n"


def explain(exc: openai.OpenAIError) -> str:
    """The most common setup mistakes, in plain words."""
    if isinstance(exc, openai.APIConnectionError):
        return f"Could not reach {settings.base_url}. Is it running?"
    if isinstance(exc, openai.AuthenticationError):
        return "OpenAI did not accept the API key. Check OPENAI_API_KEY in .env."
    if isinstance(exc, openai.NotFoundError) and settings.provider == "ollama":
        return f"Model not found. Download it with: ollama pull {settings.chat_model}"
    return str(exc)


# Last, because it matches every other address. Not there yet when only the tests run.
app.mount("/", StaticFiles(directory=PAGE, html=True, check_dir=False), name="page")
