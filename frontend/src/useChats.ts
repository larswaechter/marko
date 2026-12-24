import { useEffect, useRef, useState } from "react";
import { ask, type Message } from "./api";
import type { TurnData } from "./Turn";
import type { Settings } from "./useSettings";

export type Chat = { id: string; turns: TurnData[] };

const KEY = "chats";

/** All chats, newest first. They are kept in this browser, not on the server. */
export function useChats({ agentic, personality }: Settings) {
  const [chats, setChats] = useState<Chat[]>(load);
  const [activeId, setActiveId] = useState<string | null>(null); // null: a new, empty chat
  const [includeArchived, setIncludeArchived] = useState(false);
  const running = useRef(new Map<string, AbortController>()); // by chat id

  useEffect(() => save(chats), [chats]);

  async function send(question: string) {
    const active = chats.find((chat) => chat.id === activeId);
    const chatId = active?.id ?? crypto.randomUUID();
    const turns = active?.turns ?? [];
    const turnId = turns.length;

    // By id, so an answer lands in its own chat even if another one is open by then.
    const update = (change: (turn: TurnData) => TurnData) =>
      setChats((all) =>
        all.map((chat) =>
          chat.id === chatId
            ? { ...chat, turns: chat.turns.map((t) => (t.id === turnId ? change(t) : t)) }
            : chat,
        ),
      );

    const chat = { id: chatId, turns: [...turns, { id: turnId, question, steps: [] }] };
    setChats((all) => [chat, ...all.filter((other) => other.id !== chatId)]);
    setActiveId(chatId);

    const controller = new AbortController();
    running.current.set(chatId, controller);
    try {
      const options = { include_archived: includeArchived, agentic, personality };
      const events = ask(question, toHistory(turns), options, controller.signal);
      for await (const event of events) {
        if (event.type === "step") update((turn) => ({ ...turn, steps: [...turn.steps, event] }));
        else if (event.type === "answer") update((turn) => ({ ...turn, answer: event }));
        else throw new Error(event.message);
      }
      update((turn) =>
        turn.answer ? turn : { ...turn, error: "The connection ended before the answer." },
      );
    } catch (error) {
      const message = controller.signal.aborted ? "You stopped this answer." : (error as Error).message;
      update((turn) => ({ ...turn, error: message }));
    } finally {
      running.current.delete(chatId);
    }
  }

  function stop(id: string | null) {
    if (id !== null) running.current.get(id)?.abort();
  }

  function remove(id: string) {
    stop(id);
    setChats((all) => all.filter((chat) => chat.id !== id));
    if (id === activeId) setActiveId(null);
  }

  return {
    chats,
    activeId,
    open: setActiveId,
    send,
    stop,
    remove,
    includeArchived,
    setIncludeArchived,
  };
}

export function isRunning(turn: TurnData | undefined): boolean {
  return turn !== undefined && !turn.answer && !turn.error;
}

function toHistory(turns: TurnData[]): Message[] {
  return turns.flatMap<Message>((turn) =>
    turn.answer
      ? [
          { role: "user", content: turn.question },
          { role: "assistant", content: turn.answer.text, cited: turn.answer.cited },
        ]
      : [],
  );
}

function load(): Chat[] {
  try {
    const chats: Chat[] = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    // A question that was still running when the page closed gets no answer anymore.
    const finish = (turn: TurnData): TurnData =>
      isRunning(turn) ? { ...turn, error: "The page was closed before the answer." } : turn;
    return chats.map((chat) => ({ ...chat, turns: chat.turns.map(finish) }));
  } catch {
    return [];
  }
}

function save(chats: Chat[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(chats));
  } catch {
    // The browser's storage is full: the chats still work until the page closes.
  }
}
