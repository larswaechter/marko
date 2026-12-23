import { Moon, Sun } from "lucide-react";
import { useState } from "react";

/** Switches light and dark. index.html sets the first one: the saved choice or the system's. */
export function ThemeButton() {
  const root = document.documentElement;
  const [dark, setDark] = useState(root.classList.contains("dark"));
  const label = dark ? "Light mode" : "Dark mode";

  function toggle() {
    root.classList.toggle("dark", !dark);
    localStorage.setItem("theme", dark ? "light" : "dark");
    setDark(!dark);
  }

  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={toggle}
      className="cursor-pointer rounded-full p-2 hover:bg-neutral-100 dark:hover:bg-neutral-800"
    >
      {dark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
    </button>
  );
}
