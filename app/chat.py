"""The agent loop: the model searches and reads the docs with headingway until it can answer."""

import json
import time
from collections.abc import AsyncIterator

from headingway import DEFAULT_INSTRUCTIONS, Index
from openai import AsyncOpenAI

MAX_STEPS = 8


async def ask(
    client: AsyncOpenAI,
    model: str,
    index: Index,
    history: list[dict],
    question: str,
    filters: dict | None = None,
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
            model=model, instructions=DEFAULT_INSTRUCTIONS, input=items, **tools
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


def _arguments(raw: str) -> dict:
    try:
        arguments = json.loads(raw)
    except json.JSONDecodeError:
        return {}
    return arguments if isinstance(arguments, dict) else {}
