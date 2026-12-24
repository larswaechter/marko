"""Two ways to answer a question with headingway: the agent loop, where the model searches and
reads until it can answer, and classic RAG with one search before the answer."""

import json
import re
import time
from collections.abc import AsyncIterator, Iterable

from headingway import DEFAULT_INSTRUCTIONS, EmbeddingError, Index
from openai import AsyncOpenAI

MAX_STEPS = 8

# The default; it can be changed in the settings. The rules below and headingway's own stay.
PERSONALITY = """\
You are marko, a friendly guide who knows the way around the user's documentation.
- Be warm and down to earth, like a helpful colleague. Get to the point first, in plain words.
- A light, dry remark is welcome now and then, but not when the user has a problem or is worried.
- No emojis and no flattery."""

# Only with tools: in classic RAG the app has already searched.
SEARCH_FIRST = """\
- Only a plain greeting or a question about who you are needs no search and no source. For \
everything else, search first, also when the user is upset or in a hurry.
- "You" in a question usually means the company behind the documentation, not you."""

GREETINGS = "- When someone greets you or asks who you are, just answer. That needs no source."


async def ask(
    client: AsyncOpenAI,
    model: str,
    index: Index,
    history: list[dict],
    question: str,
    filters: dict | None = None,
    personality: str = PERSONALITY,
) -> AsyncIterator[dict]:
    """Answer one question. Yields a "step" for every tool call, then one "answer".

    ``filters`` limit which docs the model can find and read. It cannot change them.
    """
    started = time.perf_counter()
    session = index.session(filters=filters)
    items: list = [*history, {"role": "user", "content": question}]
    tokens = 0

    for step in range(MAX_STEPS):
        # On the last step, offer no tools so the model has to answer.
        tools = {} if step == MAX_STEPS - 1 else {"tools": session.openai_responses_tools()}
        response = await client.responses.create(
            model=model,
            instructions=f"{personality}\n{SEARCH_FIRST}\n\n{DEFAULT_INSTRUCTIONS}",
            input=items,
            **tools,
        )
        tokens += response.usage.total_tokens if response.usage else 0
        calls = [item for item in response.output if item.type == "function_call"]
        if not calls:
            break

        # Send the model's own output back, followed by the result of each tool call.
        items += response.output
        for call in calls:
            result = await session.aexecute(call.name, call.arguments)
            items.append(
                {"type": "function_call_output", "call_id": call.call_id, "output": result.content}
            )
            yield {
                "type": "step",
                "tool": call.name,
                "arguments": _arguments(call.arguments),
                "refs": list(dict.fromkeys(r.chunk.section_id for r in result.results)),
                "error": result.content if result.is_error else None,
            }

    text = response.output_text.strip() or "The model gave no answer. Please try again."
    yield {
        "type": "answer",
        "text": text,
        "cited": session.cited(text),  # the model received these sections
        "unknown": session.unknown(text),  # made up, or never received
        "seconds": round(time.perf_counter() - started, 1),
        "tokens": tokens,
    }


async def ask_classic(
    client: AsyncOpenAI,
    model: str,
    index: Index,
    history: list[dict],
    question: str,
    filters: dict | None = None,
    personality: str = PERSONALITY,
) -> AsyncIterator[dict]:
    """Like ``ask``, but marko searches once with the question and the model gets no tools."""
    started = time.perf_counter()
    try:
        context = await index.acontext(question, history=history, filters=filters)
    except EmbeddingError:  # as the search tool does
        context = await index.acontext(question, history=history, filters=filters, mode="keyword")
    yield {
        "type": "step",
        "tool": "search",
        "arguments": {"query": context.query},
        "refs": list(context.refs),
        "error": None,
    }

    prompt = f"{context.text}\n\nQuestion: {question}"
    response = await client.responses.create(
        model=model,
        instructions=f"{personality}\n{GREETINGS}",
        input=[*history, {"role": "user", "content": prompt}],
    )
    text = response.output_text.strip() or "The model gave no answer. Please try again."
    cited, unknown = _citations(text, context.refs)
    yield {
        "type": "answer",
        "text": text,
        "cited": cited,
        "unknown": unknown,
        "seconds": round(time.perf_counter() - started, 1),
        "tokens": response.usage.total_tokens if response.usage else 0,
    }


def _citations(text: str, refs: Iterable[str]) -> tuple[list[str], list[str]]:
    """The sources in square brackets: those the model received, and others."""
    cited, unknown = {}, {}
    for brackets in re.findall(r"\[([^\[\]\n]+)\]", text):
        for part in re.split("[,;]", brackets):
            name = part.strip(" `*")
            if any(ref == name or ref.startswith(f"{name}#") for ref in refs):
                cited[name] = True
            elif ".md" in name:
                unknown[name] = True
    return list(cited), list(unknown)


def _arguments(raw: str) -> dict:
    try:
        arguments = json.loads(raw)
    except json.JSONDecodeError:
        return {}
    return arguments if isinstance(arguments, dict) else {}
