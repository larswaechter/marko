import { Settings2 } from "lucide-react";
import { useState } from "react";
import { Switch } from "./Switch";
import type { Settings } from "./useSettings";

type Props = { settings: Settings; onChange: (changed: Partial<Settings>) => void };

/** Opens a small box with the settings. A click outside or Escape closes it. */
export function SettingsButton({ settings, onChange }: Props) {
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
          <div className="absolute top-full right-0 z-20 mt-2 w-max space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-xl shadow-neutral-900/5 dark:border-neutral-700 dark:bg-neutral-800 dark:shadow-black/20">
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
          </div>
        </>
      )}
    </div>
  );
}
