import { ChevronRight, Search } from "lucide-react";
import type { Answer, Step } from "./api";
import { CopyButton } from "./CopyButton";
import { Markdown, SourceButton } from "./Markdown";
import type { Settings } from "./useSettings";

/** One question with the steps the model took and its answer. */
export type TurnData = {
  id: number;
  question: string;
  steps: Step[];
  answer?: Answer;
  error?: string;
};

type Props = { turn: TurnData; settings: Settings; onOpenSource: (ref: string) => void };

export function Turn({ turn, settings, onOpenSource }: Props) {
  const { question, steps, answer, error } = turn;
  return (
    <section className="space-y-5">
      <div className="group/question flex items-center justify-end gap-1">
        <div className="opacity-0 group-hover/question:opacity-100 focus-within:opacity-100">
          <CopyButton text={question} label="Copy question" />
        </div>
        <h2 className="max-w-[85%] rounded-3xl bg-neutral-100 px-5 py-2.5 whitespace-pre-wrap wrap-anywhere dark:bg-neutral-800">
          {question}
        </h2>
      </div>

      {settings.steps && steps.length > 0 && (
        <details open={!answer} className="group text-sm text-neutral-500 dark:text-neutral-400">
          <summary className="flex w-fit cursor-pointer list-none items-center gap-2 rounded-md text-base [&::-webkit-details-marker]:hidden">
            <Search size={18} aria-hidden />
            {steps.length === 1 ? "1 step in your docs" : `${steps.length} steps in your docs`}
            <ChevronRight size={18} aria-hidden className="group-open:rotate-90" />
          </summary>
          <ol className="mt-3 ml-2 space-y-4 border-l border-neutral-200 pl-5 dark:border-neutral-700">
            {steps.map((step, i) => (
              <li key={i} className="space-y-2 wrap-anywhere">
                <p>{describe(step)}</p>
                {step.error && <p className="text-red-700 dark:text-red-400">{step.error}</p>}
                <Refs refs={step.refs} onOpenSource={onOpenSource} />
              </li>
            ))}
          </ol>
        </details>
      )}

      {!answer && !error && <Dots />}
      {answer && (
        <>
          <Markdown
            text={settings.sources ? answer.markdown : withoutSources(answer)}
            onOpenSource={onOpenSource}
          />
          {settings.sources && (
            <Refs
              // Sources the text names without a link, such as two in one pair of brackets.
              refs={answer.cited.filter((ref) => !answer.markdown.includes(`[\`${ref}\`](`))}
              onOpenSource={onOpenSource}
            />
          )}
          <div className="-ml-2 flex items-center gap-1 text-sm text-neutral-500 dark:text-neutral-400">
            <CopyButton
              text={settings.sources ? withoutLinks(answer.markdown) : withoutSources(answer)}
              label="Copy answer"
            />
            {answer.seconds} s · {answer.tokens.toLocaleString("en")} tokens
          </div>
        </>
      )}
      {error && <p className="text-red-700 dark:text-red-400">{error}</p>}
    </section>
  );
}

/** Moves while the model works. The box below the chat says in words what it is doing. */
function Dots() {
  return (
    <div aria-hidden className="flex gap-1.5 py-2">
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          style={{ animationDelay: `${delay}ms` }}
          className="size-2 animate-bounce rounded-full bg-emerald-600 motion-reduce:animate-none dark:bg-emerald-400"
        />
      ))}
    </div>
  );
}

function Refs({ refs, onOpenSource }: { refs: string[]; onOpenSource: (ref: string) => void }) {
  if (refs.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {refs.map((ref) => (
        <SourceButton key={ref} sourceRef={ref} onOpen={onOpenSource} />
      ))}
    </div>
  );
}

export function describe({ tool, arguments: { query, path } }: Step): string {
  if (tool === "search") return `Searched for “${query ?? ""}”`;
  if (tool === "read") return `Read ${path ?? ""}`;
  return path ? `Looked at the outline of ${path}` : "Looked at the outline";
}

/** The answer with sources as [guide.md#setup], because the links only work on this page. */
function withoutLinks(markdown: string): string {
  return markdown.replace(/\[`([^`]+)`\]\(\/api\/source\?ref=[^)]*\)/g, "[$1]");
}

/** The answer without its sources, linked or only named in brackets. */
function withoutSources({ markdown, cited }: Answer): string {
  return markdown
    .replace(/(?: ?\[`[^`]+`\]\(\/api\/source\?ref=[^)]*\)(?:[,;](?= ?\[`))?)+/g, "")
    .replace(/ ?\[[^[\]\n]+\](?!\()/g, (named) =>
      cited.some((ref) => named.includes(ref)) ? "" : named,
    );
}
