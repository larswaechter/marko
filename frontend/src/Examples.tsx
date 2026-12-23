type Props = { documents: string[]; onSelect: (question: string) => void };

const QUESTIONS = [
  "How many sensors can one hub handle?",
  "Which plans include Pollenstack?",
  "What does error BL-307 mean?",
];

/** Questions about the sample docs. With your own docs, nothing shows. */
export function Examples({ documents, onSelect }: Props) {
  if (!documents.includes("products/brimloop-hub.md")) return null;
  return (
    <ul className="mt-4 grid gap-2 sm:grid-cols-3">
      {QUESTIONS.map((question) => (
        <li key={question}>
          <button
            type="button"
            onClick={() => onSelect(question)}
            className="h-full w-full cursor-pointer rounded-2xl border border-neutral-200 px-4 py-3 text-left text-sm text-neutral-600 hover:border-neutral-300 hover:bg-neutral-50 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            {question}
          </button>
        </li>
      ))}
    </ul>
  );
}
