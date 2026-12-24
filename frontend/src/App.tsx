import { useEffect, useRef, useState } from "react";
import { getSource, type Source, type Status } from "./api";
import { Composer } from "./Composer";
import { Examples } from "./Examples";
import { SettingsButton } from "./SettingsButton";
import { Sidebar } from "./Sidebar";
import { SourcePanel } from "./SourcePanel";
import { ThemeButton } from "./ThemeButton";
import { describe, Turn } from "./Turn";
import { isRunning, useChats } from "./useChats";
import { useSettings } from "./useSettings";
import { useStatus } from "./useStatus";

export function App() {
  const { status, unreachable, reload } = useStatus();
  const { settings, change } = useSettings();
  const { chats, activeId, open, send, stop, remove, includeArchived, setIncludeArchived } =
    useChats(settings);
  const [source, setSource] = useState<{ ref: string; source: Source } | null>(null);
  const end = useRef<HTMLDivElement>(null);

  const turns = chats.find((chat) => chat.id === activeId)?.turns ?? [];
  const last = turns.at(-1);
  const lastStep = last?.steps.at(-1);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" }); // no return: newer browsers return a promise
  }, [activeId, last]);

  async function openSource(ref: string) {
    try {
      setSource({ ref, source: await getSource(ref) });
    } catch (error) {
      setSource({ ref, source: { text: (error as Error).message, start: 1, end: 1 } });
    }
  }

  return (
    <div className="flex h-dvh flex-col bg-neutral-50 text-neutral-900 md:flex-row dark:bg-neutral-950 dark:text-neutral-100">
      <Sidebar
        documents={status?.documents ?? []}
        chats={chats}
        activeId={activeId}
        onOpenChat={(id) => {
          open(id);
          setSource(null);
        }}
        onDeleteChat={remove}
        onReload={reload}
        onOpenSource={openSource}
      />

      <div
        className={`flex min-h-0 min-w-0 flex-1 border-neutral-200 bg-white md:m-2 md:ml-0 md:rounded-3xl md:border dark:border-neutral-800 dark:bg-neutral-900 ${turns.length === 0 ? "glow" : ""}`}
      >
        <main className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center gap-3 px-5 py-2.5">
            <StatusLine status={status} unreachable={unreachable} />
            <div className="flex">
              <SettingsButton
                settings={settings}
                defaultPersonality={status?.personality ?? ""}
                onChange={change}
              />
              <ThemeButton />
            </div>
          </header>

          <div className={`flex min-h-0 flex-1 flex-col ${turns.length === 0 ? "justify-center" : ""}`}>
            {turns.length === 0 ? (
              <div className="px-5 pb-8 text-center">
                <img
                  src="/favicon.svg"
                  alt=""
                  className="mx-auto mb-5 size-14 drop-shadow-lg drop-shadow-emerald-600/30"
                />
                <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
                  Chat with your docs
                </h2>
                {settings.sources && (
                  <p className="mt-3 text-balance text-neutral-500 dark:text-neutral-400">
                    Every answer links to the sections it comes from
                  </p>
                )}
              </div>
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6" aria-live="polite">
                <div className="mx-auto max-w-3xl space-y-10">
                  {turns.map((turn) => (
                    <Turn
                      key={turn.id}
                      turn={turn}
                      settings={settings}
                      onOpenSource={openSource}
                    />
                  ))}
                  <div ref={end} />
                </div>
              </div>
            )}
            <div className="mx-auto w-full max-w-[50.5rem] px-5 pb-5">
              <Composer
                ready={status?.state === "ready"}
                activity={
                  isRunning(last)
                    ? settings.steps && lastStep
                      ? describe(lastStep)
                      : "Thinking…"
                    : null
                }
                archived={status?.has_archived ? includeArchived : null}
                onArchivedChange={setIncludeArchived}
                onSend={send}
                onStop={() => stop(activeId)}
              />
              {turns.length === 0 && (
                <Examples documents={status?.documents ?? []} onSelect={send} />
              )}
            </div>
          </div>
        </main>

        {source && (
          <SourcePanel
            name={source.ref}
            source={source.source}
            onOpenSource={openSource}
            onClose={() => setSource(null)}
          />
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
