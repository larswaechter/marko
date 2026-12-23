"""The sections an answer cites: links to them, and their text."""

from urllib.parse import quote

from headingway import Index


def link_citations(text: str, cited: list[str], unknown: list[str]) -> str:
    """Turn [guide.md#setup] into a markdown link the page opens beside the chat."""
    for ref in cited:
        text = text.replace(f"[{ref}]", f"[`{ref}`](/api/source?ref={quote(ref)})")
    for ref in unknown:
        text = text.replace(f"[{ref}]", "[source not found]")
    return text


def source_text(index: Index, ref: str) -> str | None:
    """A document, or a section with its subsections. None if it does not exist."""
    name = ref.partition("#")[0]
    document = index.document(name)
    sections = index.sections(name)
    start = next((i for i, s in enumerate(sections) if s.id == ref), None)
    if document is None or start is None:
        return None

    section = sections[start]
    end = section.end_line
    for other in sections[start + 1 :]:
        if other.level <= section.level:
            break
        end = other.end_line
    return "\n".join(document.text.splitlines()[section.start_line - 1 : end])
