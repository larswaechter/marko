"""The sections an answer cites: links to them, and where they are in their document."""

import re
from urllib.parse import quote

from headingway import Index


def link_citations(text: str, cited: list[str], unknown: list[str]) -> str:
    """Turn [guide.md#setup] into a markdown link the page opens beside the chat."""
    links = {ref: f"[`{ref}`](/api/source?ref={quote(ref)})" for ref in cited}
    links |= {ref: "[source not found]" for ref in unknown}
    for ref, link in links.items():
        # Some models add an invented address, as in [guide.md#setup](https://example.com).
        # Others put spaces or backticks around the source.
        pattern = r"\[[ `*]*" + re.escape(ref) + r"[ `*]*\](\([^()\s]*\))?"
        text = re.sub(pattern, lambda _, link=link: link, text)
    return text


def find_source(index: Index, ref: str) -> dict | None:
    """The document ``ref`` is in, without its frontmatter, and the lines of the section with
    its subsections. None if it does not exist."""
    name = ref.partition("#")[0]
    document = index.document(name)
    sections = index.sections(name)
    position = next((i for i, s in enumerate(sections) if s.id == ref), None)
    if document is None or position is None:
        return None

    section = sections[position]
    end = section.end_line
    for other in sections[position + 1 :]:
        if other.level <= section.level:
            break
        end = other.end_line
    skipped = sections[0].start_line - 1  # the frontmatter
    return {
        "text": "\n".join(document.text.splitlines()[skipped:]),
        "start": section.start_line - skipped,
        "end": end - skipped,
    }
