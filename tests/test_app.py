"""Tests with a scripted model instead of a real one, so they are fast and free."""

import json
from types import SimpleNamespace

import httpx
import openai
import pytest
from fastapi.testclient import TestClient
from headingway import DEFAULT_INSTRUCTIONS, Index, TextSource

from app import main
from app.chat import PERSONALITY
from app.sources import link_citations

GUIDE = """---
title: Hub
---
# Hub

Intro.

## Setup

Plug it in.

### Sensors

Up to 24 sensors

## Warranty

30 months.
"""


def call(name, **arguments):
    return SimpleNamespace(
        type="function_call", name=name, arguments=json.dumps(arguments), call_id="c1"
    )


class FakeClient:
    """Returns the given outputs in order: a list of tool calls, a text, or an exception."""

    def __init__(self, *outputs):
        self.outputs = list(outputs)
        self.requests = []
        self.responses = SimpleNamespace(create=self.create)

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc_info):
        pass

    async def create(self, **request):
        self.requests.append({**request, "input": list(request["input"])})
        output = self.outputs.pop(0) if len(self.outputs) > 1 else self.outputs[0]
        if isinstance(output, Exception):
            raise output
        is_text = isinstance(output, str)
        return SimpleNamespace(
            output=[] if is_text else output,
            output_text=output if is_text else "",
            usage=SimpleNamespace(total_tokens=10),
        )


@pytest.fixture
def index():
    return Index(TextSource({"hub.md": GUIDE}))


@pytest.fixture
def web(index, monkeypatch):
    index.refresh()
    monkeypatch.setattr(main, "index", index)
    monkeypatch.setattr(main, "status", {"state": "ready", "error": None})
    return TestClient(main.app, base_url="http://localhost")  # no startup, so no indexing


def chat(web, monkeypatch, client, **body):
    monkeypatch.setattr(
        main,
        "settings",
        SimpleNamespace(
            client=lambda: client, chat_model="fake", provider="ollama", base_url="http://ollama"
        ),
    )
    response = web.post("/api/chat", json={"question": "How many sensors?", **body})
    assert response.status_code == 200
    return [json.loads(line) for line in response.text.splitlines()]


def test_searches_then_answers_with_a_linked_source(web, monkeypatch):
    client = FakeClient([call("search", query="sensors")], "24 [hub.md#sensors] [made.md#up]")
    step, answer = chat(web, monkeypatch, client)
    assert step["arguments"] == {"query": "sensors"}
    assert "hub.md#sensors" in step["refs"]
    assert answer["cited"] == ["hub.md#sensors"]
    assert "[`hub.md#sensors`](/api/source?ref=hub.md%23sensors)" in answer["markdown"]
    assert "made.md" not in answer["markdown"]
    assert answer["tokens"] == 20
    assert "24 sensors" in client.requests[1]["input"][-1]["output"]


def test_failed_tool_call_is_shown_and_does_not_stop_the_chat(web, monkeypatch):
    client = FakeClient([call("read", path="missing.md")], "I don't know.")
    step, answer = chat(web, monkeypatch, client)
    assert step["error"]
    assert answer["text"] == "I don't know."


def test_last_step_offers_no_tools(web, monkeypatch):
    client = FakeClient([call("outline")])
    events = chat(web, monkeypatch, client)
    assert "tools" in client.requests[0]
    assert "tools" not in client.requests[-1]
    assert events[-1]["type"] == "answer"


def test_history_is_sent_before_the_question(web, monkeypatch):
    client = FakeClient("Yes.")
    history = [{"role": "user", "content": "Hi"}, {"role": "assistant", "content": "Hello"}]
    chat(web, monkeypatch, client, history=history)
    assert [m["content"] for m in client.requests[0]["input"]] == [
        "Hi",
        "Hello",
        "How many sensors?",
    ]


def test_follow_up_may_cite_the_sources_of_earlier_answers(web, monkeypatch):
    first = {
        "role": "assistant",
        "content": "24 [hub.md#sensors] [made.md#up]",
        "cited": ["hub.md#sensors", "hub.md#removed"],
    }
    client = FakeClient("Yes, 24 [hub.md#sensors]. [hub.md#removed] [made.md#up] [hub.md#setup]")
    [answer] = chat(web, monkeypatch, client, history=[first])
    assert "cited" not in client.requests[0]["input"][0]
    assert answer["cited"] == ["hub.md#sensors"]
    assert answer["unknown"] == ["hub.md#removed", "made.md#up", "hub.md#setup"]
    assert "(/api/source?ref=hub.md%23sensors)" in answer["markdown"]
    assert answer["markdown"].count("[source not found]") == 3


def test_archived_pages_are_only_found_when_included(monkeypatch):
    old = "---\nstatus: archived\n---\n# Old hub\n\nUp to 8 sensors"
    index = Index(TextSource({"hub.md": GUIDE, "old.md": old}))
    index.refresh()
    monkeypatch.setattr(main, "index", index)
    monkeypatch.setattr(main, "status", {"state": "ready", "error": None})
    web = TestClient(main.app, base_url="http://localhost")
    assert web.get("/api/status").json()["has_archived"] is True

    for included in (False, True):
        calls = [call("search", query="sensors")], [call("read", path="old.md")], "24"
        search, read, _ = chat(web, monkeypatch, FakeClient(*calls), include_archived=included)
        assert ("old.md#old-hub" in search["refs"]) is included
        assert (read["error"] is None) is included


def test_classic_rag_searches_once_and_offers_no_tools(web, monkeypatch):
    client = FakeClient("24 [hub.md#sensors; made.md#up] [hub.md] [1]")
    history = [{"role": "user", "content": "Hi"}, {"role": "assistant", "content": "Hello"}]
    step, answer = chat(web, monkeypatch, client, history=history, agentic=False)
    assert step["tool"] == "search"
    assert "hub.md#sensors" in step["refs"]
    [request] = client.requests
    assert "tools" not in request
    assert [m["content"] for m in request["input"][:2]] == ["Hi", "Hello"]
    assert "Up to 24 sensors" in request["input"][-1]["content"]
    assert request["input"][-1]["content"].endswith("Question: How many sensors?")
    assert answer["cited"] == ["hub.md#sensors", "hub.md"]
    assert answer["unknown"] == ["made.md#up"]
    assert answer["tokens"] == 10


@pytest.mark.parametrize("agentic", [True, False])
def test_own_personality_replaces_the_default_but_not_the_rules(web, monkeypatch, agentic):
    client = FakeClient("Arr.")
    chat(web, monkeypatch, client, agentic=agentic)
    chat(web, monkeypatch, client, agentic=agentic, personality="You are a pirate.")
    default, own = (request["instructions"] for request in client.requests)
    assert default.startswith(PERSONALITY)
    assert own == default.replace(PERSONALITY, "You are a pirate.")
    assert (DEFAULT_INSTRUCTIONS in own) is agentic


def test_too_long_personality_is_refused(web):
    body = {"question": "Hi", "personality": "x" * 2001}
    assert web.post("/api/chat", json=body).status_code == 422


def test_classic_rag_keeps_archived_pages_out(monkeypatch):
    old = "---\nstatus: archived\n---\n# Old hub\n\nUp to 8 sensors"
    index = Index(TextSource({"hub.md": GUIDE, "old.md": old}))
    index.refresh()
    monkeypatch.setattr(main, "index", index)
    monkeypatch.setattr(main, "status", {"state": "ready", "error": None})
    web = TestClient(main.app, base_url="http://localhost")
    for included in (False, True):
        options = {"agentic": False, "include_archived": included}
        client = FakeClient("24")
        step, _ = chat(web, monkeypatch, client, **options)
        assert ("old.md#old-hub" in step["refs"]) is included
        assert ("Up to 8" in client.requests[0]["input"][-1]["content"]) is included


def test_model_server_not_running(web, monkeypatch):
    error = openai.APIConnectionError(request=httpx.Request("POST", "http://ollama"))
    [event] = chat(web, monkeypatch, FakeClient(error))
    assert event == {"type": "error", "message": "Could not reach http://ollama. Is it running?"}


def test_status_lists_the_documents(web):
    status = web.get("/api/status").json()
    assert status["documents"] == ["hub.md"]
    assert status["has_archived"] is False


def test_no_answers_while_indexing(web, monkeypatch):
    monkeypatch.setattr(main, "status", {"state": "indexing", "error": None})
    assert web.post("/api/chat", json={"question": "Hi"}).status_code == 503


def test_other_host_names_are_refused(web):
    assert web.get("/api/status", headers={"Host": "evil.example"}).status_code == 400


def test_source_is_the_whole_document_with_the_lines_of_the_section(web):
    source = web.get("/api/source", params={"ref": "hub.md#setup"}).json()
    assert source["text"].startswith("# Hub")  # no frontmatter
    section = source["text"].splitlines()[source["start"] - 1 : source["end"]]
    assert section[0] == "## Setup"
    assert "Up to 24 sensors" in "\n".join(section)
    assert "## Warranty" not in section

    document = web.get("/api/source", params={"ref": "hub.md"}).json()
    assert document["start"] == 1
    assert web.get("/api/source", params={"ref": "hub.md#nope"}).status_code == 404


def test_unusual_file_names_are_linked():
    text = link_citations("See [a_b (1).md#x_y].", ["a_b (1).md#x_y"], [])
    assert "(/api/source?ref=a_b%20%281%29.md%23x_y)" in text


@pytest.mark.parametrize("cited", ["[ hub.md#setup ]", "[`hub.md#setup`]", "[ **hub.md#setup** ]"])
def test_spaces_and_markup_around_a_source_do_not_matter(cited):
    link = "[`hub.md#setup`](/api/source?ref=hub.md%23setup)"
    assert link_citations(f"24 {cited}.", ["hub.md#setup"], []) == f"24 {link}."
    assert link_citations(f"24 {cited}.", [], ["hub.md#setup"]) == "24 [source not found]."


def test_an_address_the_model_adds_to_a_source_is_dropped(web, monkeypatch):
    answer = "24 [hub.md#setup](https://example.com/hub.md#setup), 9 [made.md#up](https://x.com)."
    client = FakeClient([call("search", query="sensors")], answer)
    markdown = chat(web, monkeypatch, client)[-1]["markdown"]
    link = "[`hub.md#setup`](/api/source?ref=hub.md%23setup)"
    assert markdown == f"24 {link}, 9 [source not found]."
