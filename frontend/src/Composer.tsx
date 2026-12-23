import { ArrowUp, Square } from "lucide-react";
import { useState } from "react";

type Props = {
  ready: boolean;
  /** What the model is doing right now, or null when it is not working. */
  activity: string | null;
  /** Whether archived pages are searched too, or null when the docs have none. */
  archived: boolean | null;
  onArchivedChange: (included: boolean) => void;
  onSend: (question: string) => void;
  onStop: () => void;
};

const ROUND_BUTTON =
  "grid size-10 cursor-pointer place-items-center rounded-full bg-emerald-600 text-white transition-colors hover:bg-emerald-700 disabled:cursor-default disabled:bg-neutral-200 disabled:text-neutral-500 dark:disabled:bg-neutral-700 dark:disabled:text-neutral-400";

export function Composer({
  ready,
  activity,
  archived,
  onArchivedChange,
  onSend,
  onStop,
}: Props) {
  const [text, setText] = useState("");
  const canSend = ready && activity === null && text.trim() !== "";

  function send() {
    if (!canSend) return;
    onSend(text.trim());
    setText("");
  }

  return (
    <form
      className="rounded-[1.75rem] border border-neutral-200 bg-white p-3 shadow-xl shadow-neutral-900/5 transition focus-within:border-emerald-500/60 focus-within:ring-4 focus-within:ring-emerald-500/10 dark:border-neutral-700 dark:bg-neutral-800 dark:shadow-black/20 dark:focus-within:border-emerald-500/50"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      {activity !== null && (
        <p
          role="status"
          className="mb-2 w-fit max-w-full truncate rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 text-sm text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
        >
          <span className="animate-pulse motion-reduce:animate-none">{activity}</span>
        </p>
      )}
      <textarea
        className="field-sizing-content block max-h-48 w-full resize-none bg-transparent px-3 pt-2 pb-1 outline-none placeholder:text-neutral-500 dark:placeholder:text-neutral-400"
        rows={1}
        maxLength={4000}
        autoFocus
        placeholder="Ask your docs…"
        aria-label="Question"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            send();
          }
        }}
      />
      <div className="flex items-center justify-between">
        {archived !== null && (
          <label className="flex cursor-pointer items-center gap-2 px-3 text-sm text-neutral-500 dark:text-neutral-400">
            <input
              type="checkbox"
              role="switch"
              className="peer sr-only"
              checked={archived}
              onChange={(event) => onArchivedChange(event.target.checked)}
            />
            <span
              aria-hidden
              className="h-5 w-9 rounded-full bg-neutral-300 p-0.5 transition-colors peer-checked:bg-emerald-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-emerald-600 after:block after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-4 dark:bg-neutral-600 dark:peer-checked:bg-emerald-600"
            />
            Include archived pages
          </label>
        )}
        {activity === null ? (
          <button type="submit" aria-label="Send" disabled={!canSend} className={`ml-auto ${ROUND_BUTTON}`}>
            <ArrowUp size={20} aria-hidden />
          </button>
        ) : (
          <button type="button" aria-label="Stop" onClick={onStop} className={`ml-auto ${ROUND_BUTTON}`}>
            <Square size={14} fill="currentColor" aria-hidden />
          </button>
        )}
      </div>
    </form>
  );
}
