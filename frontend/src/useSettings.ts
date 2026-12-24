import { useState } from "react";

export type Settings = {
  /** Whether answers show the steps and the sources. */
  steps: boolean;
  sources: boolean;
  /** Whether the model searches by itself, or gets the results of one search (classic RAG). */
  agentic: boolean;
  /** The user's own text for marko's personality. Not set: the default from the server. */
  personality?: string;
};

const KEY = "settings";

/** The browser remembers the settings. */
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
  const defaults: Settings = { steps: true, sources: true, agentic: true };
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return defaults;
  }
}
