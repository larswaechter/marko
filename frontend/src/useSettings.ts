import { useState } from "react";

/** What an answer shows besides its text. */
export type Settings = { steps: boolean; sources: boolean };

const KEY = "settings";

/** The browser remembers the settings. They also apply to earlier answers. */
export function useSettings() {
  const [settings, setSettings] = useState<Settings>(load);

  function change(changed: Partial<Settings>) {
    const next = { ...settings, ...changed };
    localStorage.setItem(KEY, JSON.stringify(next));
    setSettings(next);
  }

  return { settings, change };
}

function load(): Settings {
  const defaults = { steps: true, sources: true };
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return defaults;
  }
}
