// Calls to the backend. The types mirror what app/main.py and app/chat.py send.

export type Status = {
  state: "indexing" | "ready" | "error";
  error: string | null;
  documents: string[];
  has_archived: boolean;
  model: string;
  personality: string; // the default
};

export type Step = {
  type: "step";
  tool: string;
  arguments: { query?: string; path?: string };
  refs: string[];
  error: string | null;
};

export type Answer = {
  type: "answer";
  text: string; // as the model wrote it
  markdown: string; // with links to the cited sections
  cited: string[];
  seconds: number;
  tokens: number;
};

export type ChatEvent = Step | Answer | { type: "error"; message: string };

/** A document and the lines of the cited section in it, counted from 1. */
export type Source = { text: string; start: number; end: number };

export type Message = { role: "user" | "assistant"; content: string; cited?: string[] };

export async function getStatus(): Promise<Status> {
  return (await request("/api/status")).json();
}

export async function reloadDocs(): Promise<void> {
  await request("/api/refresh", { method: "POST" });
}

export async function getSource(ref: string): Promise<Source> {
  return (await request(`/api/source?ref=${encodeURIComponent(ref)}`)).json();
}

/** Ask a question. The server sends one JSON object per line while the model works. */
export async function* ask(
  question: string,
  history: Message[],
  options: { include_archived: boolean; agentic: boolean; personality?: string },
  signal: AbortSignal,
): AsyncGenerator<ChatEvent> {
  const response = await request("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, history, ...options }),
    signal,
  });
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) return;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop()!;
    for (const line of lines) yield JSON.parse(line);
  }
}

async function request(url: string, options?: RequestInit): Promise<Response> {
  const response = await fetch(url, options);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body?.detail;
    throw new Error(typeof detail === "string" ? detail : `The server answered ${response.status}.`);
  }
  return response;
}
