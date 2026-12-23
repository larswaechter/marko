"""Settings from environment variables, and the clients for OpenAI or Ollama."""

import os
from dataclasses import dataclass

from headingway import OpenAICompatibleEmbedder
from openai import AsyncOpenAI

# Ollama speaks the same API as OpenAI, so only the address, key and models differ.
DEFAULT_MODELS = {
    "openai": ("gpt-5.6-luna", "text-embedding-3-small"),
    "ollama": ("qwen3:8b", "bge-m3"),
}


@dataclass(frozen=True)
class Settings:
    provider: str
    base_url: str
    api_key: str
    chat_model: str
    embedding_model: str
    docs_dir: str
    index_path: str

    @classmethod
    def from_env(cls) -> "Settings":
        provider = os.environ.get("PROVIDER") or "openai"
        if provider not in DEFAULT_MODELS:
            raise ValueError(f"PROVIDER must be 'openai' or 'ollama', not {provider!r}")
        chat_model, embedding_model = DEFAULT_MODELS[provider]

        if provider == "ollama":
            base_url = os.environ.get("OLLAMA_URL") or "http://localhost:11434/v1"
            api_key = "ollama"  # the client wants a key, Ollama ignores it
        else:
            base_url = "https://api.openai.com/v1"
            api_key = os.environ.get("OPENAI_API_KEY", "")

        return cls(
            provider=provider,
            base_url=base_url,
            api_key=api_key,
            chat_model=os.environ.get("CHAT_MODEL") or chat_model,
            embedding_model=os.environ.get("EMBEDDING_MODEL") or embedding_model,
            docs_dir=os.environ.get("DOCS_DIR") or "docs",
            index_path=os.environ.get("INDEX_PATH") or "index.sqlite",
        )

    def problem(self) -> str | None:
        """What is missing before the app can start, or None."""
        if self.provider == "openai" and not self.api_key:
            return "OPENAI_API_KEY is not set. Add it to .env, or set PROVIDER=ollama."
        return None

    def client(self) -> AsyncOpenAI:
        return AsyncOpenAI(base_url=self.base_url, api_key=self.api_key)

    def embedder(self) -> OpenAICompatibleEmbedder:
        return OpenAICompatibleEmbedder(
            self.embedding_model, base_url=self.base_url, api_key=self.api_key
        )
