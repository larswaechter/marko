import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ask, getSource, type Message, type Status } from "./api";
import { Composer } from "./Composer";
import { Markdown } from "./Markdown";
import { Sidebar } from "./Sidebar";
import { ThemeButton } from "./ThemeButton";
import { describe, Turn, type TurnData } from "./Turn";
import { useStatus } from "./useStatus";

export function App() {
  const { status, unreachable, reload } = useStatus();
  const [turns, setTurns] = useState<TurnData[]>([]);
  const [source, setSource] = useState<{ ref: string; text: string } | null>(null);
  const end = useRef<HTMLDivElement>(null);

  const last = turns.at(-1);
  const busy = last !== undefined && !last.answer && !last.error;
  const lastStep = last?.steps.at(-1);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" }); // no return: newer browsers return a promise
  }, [turns]);

  async function send(question: string) {
    const id = turns.length;
    const history = turns.flatMap<Message>((turn) =>
      turn.answer
        ? [
            { role: "user", content: turn.question },
            { role: "assistant", content: turn.answer.text },
          ]
        : [],
    );
    const update = (change: (turn: TurnData) => TurnData) =>
      setTurns((all) => all.map((turn) => (turn.id === id ? change(turn) : turn)));

    setTurns([...turns, { id, question, steps: [] }]);
    try {
      for await (const event of ask(question, history)) {
        if (event.type === "step") update((turn) => ({ ...turn, steps: [...turn.steps, event] }));
        else if (event.type === "answer") update((turn) => ({ ...turn, answer: event }));
        else throw new Error(event.message);
      }
      update((turn) =>
        turn.answer ? turn : { ...turn, error: "The connection ended before the answer." },
      );
    } catch (error) {
      update((turn) => ({ ...turn, error: (error as Error).message }));
    }
  }

  async function openSource(ref: string) {
    try {
      setSource({ ref, text: await getSource(ref) });
    } catch (error) {
      setSource({ ref, text: (error as Error).message });
    }
  }

  return (
    <div className="flex h-dvh flex-col bg-neutral-50 text-neutral-900 md:flex-row dark:bg-neutral-950 dark:text-neutral-100">
      <Sidebar
        documents={status?.documents ?? []}
        busy={busy}
        onNewChat={() => {
          setTurns([]);
          setSource(null);
        }}
        onReload={reload}
        onOpenSource={openSource}
      />

      <div className="flex min-h-0 min-w-0 flex-1 border-neutral-200 bg-white md:m-2 md:ml-0 md:rounded-3xl md:border dark:border-neutral-800 dark:bg-neutral-900">
        <main className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center gap-3 px-5 py-2.5">
            <StatusLine status={status} unreachable={unreachable} />
            <ThemeButton />
          </header>

          <div className={`flex min-h-0 flex-1 flex-col ${turns.length === 0 ? "justify-center" : ""}`}>
            {turns.length === 0 ? (
              <div className="px-5 pb-8 text-center">
                <h2 className="text-3xl font-semibold tracking-tight">Chat with your docs</h2>
                <p className="mt-2 text-neutral-500 dark:text-neutral-400">
                  Every answer links to the sections it comes from
                </p>
              </div>
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6" aria-live="polite">
                <div className="mx-auto max-w-3xl space-y-10">
                  {turns.map((turn) => (
                    <Turn key={turn.id} turn={turn} onOpenSource={openSource} />
                  ))}
                  <div ref={end} />
                </div>
              </div>
            )}
            <div className="mx-auto w-full max-w-[50.5rem] px-5 pb-5">
              <Composer
                ready={status?.state === "ready"}
                activity={busy ? (lastStep ? describe(lastStep) : "Thinking…") : null}
                onSend={send}
              />
            </div>
          </div>
        </main>

        {source && (
          <aside
            aria-label="Source"
            className="fixed inset-0 z-10 flex flex-col border-neutral-200 bg-white md:static md:w-2/5 md:rounded-r-3xl md:border-l dark:border-neutral-800 dark:bg-neutral-900"
          >
            <header className="flex items-center gap-3 px-5 py-3">
              <p className="min-w-0 flex-1 text-sm font-medium wrap-anywhere">{source.ref}</p>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setSource(null)}
                className="cursor-pointer rounded-full p-2 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <X size={18} aria-hidden />
              </button>
            </header>
            <div key={source.ref} className="flex-1 overflow-y-auto px-5 pb-6">
              <Markdown text={source.text} onOpenSource={openSource} />
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

function StatusLine({ status, unreachable }: { status: Status | null; unreachable: boolean }) {
  let text = "Loading…";
  let dot = "bg-amber-500";
  if (unreachable) [text, dot] = ["The server does not respond.", "bg-red-500"];
  else if (status?.state === "indexing") text = "Indexing your docs…";
  else if (status?.state === "error") [text, dot] = [status.error ?? "", "bg-red-500"];
  else if (status) [text, dot] = [status.model, "bg-emerald-500"];
  return (
    <p role="status" className="flex min-w-0 flex-1 items-center gap-2.5 text-sm font-medium">
      <span className={`size-2 shrink-0 rounded-full ${dot}`} />
      {text}
    </p>
  );
}
