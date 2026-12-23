import { CircleAlert, Smartphone, Umbrella } from "lucide-react";

type Props = { documents: string[]; onSelect: (question: string) => void };

const QUESTIONS = [
  { icon: Umbrella, question: "Which plans include travel insurance, and what do they cost?" },
  { icon: Smartphone, question: "How much money can I send right after getting a new phone?" },
  { icon: CircleAlert, question: "What does error NV-302 mean?" },
];

/** Questions about the sample docs. With your own docs, nothing shows. */
export function Examples({ documents, onSelect }: Props) {
  if (!documents.includes("plans/compare-plans.md")) return null;
  return (
    <ul className="mt-4 grid gap-3 sm:grid-cols-3">
      {QUESTIONS.map(({ icon: Icon, question }) => (
        <li key={question}>
          <button
            type="button"
            onClick={() => onSelect(question)}
            className="flex h-full w-full cursor-pointer items-center gap-3 rounded-2xl border border-neutral-200 bg-white/60 p-4 text-left text-sm text-neutral-600 transition hover:border-emerald-500/50 hover:bg-white hover:text-neutral-900 hover:shadow-md sm:flex-col sm:items-start dark:border-neutral-700/70 dark:bg-neutral-800/50 dark:text-neutral-300 dark:hover:border-emerald-500/50 dark:hover:bg-neutral-800 dark:hover:text-white"
          >
            <span className="shrink-0 rounded-xl bg-emerald-50 p-2 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              <Icon size={18} aria-hidden />
            </span>
            {question}
          </button>
        </li>
      ))}
    </ul>
  );
}
