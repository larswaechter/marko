import { Settings2 } from "lucide-react";
import { useState } from "react";
import { Switch } from "./Switch";
import type { Settings } from "./useSettings";

type Props = {
  settings: Settings;
  defaultPersonality: string;
  onChange: (changed: Partial<Settings>) => void;
};

/** Opens a small box with the settings. A click outside or Escape closes it. */
export function SettingsButton({ settings, defaultPersonality, onChange }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative" onKeyDown={(event) => event.key === "Escape" && setOpen(false)}>
      <button
        type="button"
        title="Settings"
        aria-label="Settings"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="block cursor-pointer rounded-full p-2 hover:bg-neutral-100 dark:hover:bg-neutral-800"
      >
        <Settings2 size={18} aria-hidden />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute top-full -right-10 z-20 mt-2 w-82 space-y-3 sm:right-0 rounded-2xl border border-neutral-200 bg-white p-4 shadow-xl shadow-neutral-900/5 dark:border-neutral-700 dark:bg-neutral-800 dark:shadow-black/20">
            <Switch
              label="Show steps"
              checked={settings.steps}
              onChange={(steps) => onChange({ steps })}
            />
            <Switch
              label="Show sources"
              checked={settings.sources}
              onChange={(sources) => onChange({ sources })}
            />
            <div className="border-t border-neutral-200 pt-3 dark:border-neutral-700">
              <Switch
                label="Let the model search by itself"
                checked={settings.agentic}
                onChange={(agentic) => onChange({ agentic })}
              />
              <p className="mt-1.5 pl-11 text-xs text-neutral-500 dark:text-neutral-400">
                {settings.agentic
                  ? "Agentic RAG: it can search several times"
                  : "Classic RAG: one search before the answer"}
              </p>
            </div>
            <div className="border-t border-neutral-200 pt-3 dark:border-neutral-700">
              <div className="flex items-center justify-between text-sm text-neutral-500 dark:text-neutral-400">
                <label htmlFor="personality">Personality</label>
                {settings.personality !== undefined && (
                  <button
                    type="button"
                    onClick={() => onChange({ personality: undefined })}
                    className="cursor-pointer text-xs hover:text-neutral-900 dark:hover:text-neutral-100"
                  >
                    Reset
                  </button>
                )}
              </div>
              <textarea
                id="personality"
                rows={7}
                maxLength={2000}
                value={settings.personality ?? defaultPersonality}
                onChange={(event) => onChange({ personality: event.target.value })}
                className="mt-2 block w-full resize-y rounded-xl border border-neutral-200 bg-transparent p-2.5 text-xs leading-relaxed focus-visible:outline-2 focus-visible:outline-emerald-600 dark:border-neutral-600"
              />
              <p className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                Used from your next question. The rules for searching and citing stay.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
