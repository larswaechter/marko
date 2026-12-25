import { X } from "lucide-react";
import { useEffect } from "react";
import type { Source } from "./api";
import { Markdown } from "./Markdown";

type Props = {
  /** The document or section, such as guide.md#setup. */
  name: string;
  source: Source;
  onOpenSource: (ref: string) => void;
  onClose: () => void;
};

/** A document beside the chat, scrolled to the cited section. */
export function SourcePanel({ name, source, onOpenSource, onClose }: Props) {
  const isSection = name.includes("#");

  useEffect(() => {
    document.getElementById("cited")?.scrollIntoView({ block: "start" });
  }, [source]);

  return (
    <aside
      aria-label="Source"
      className="fixed inset-0 z-10 flex flex-col border-neutral-200 bg-white md:static md:w-2/5 md:rounded-r-3xl md:border-l dark:border-neutral-800 dark:bg-neutral-900"
    >
      <header className="flex items-center gap-3 px-5 py-3">
        <p className="min-w-0 flex-1 text-sm font-medium wrap-anywhere">{name}</p>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="cursor-pointer rounded-full p-2 hover:bg-neutral-100 dark:hover:bg-neutral-800"
        >
          <X size={18} aria-hidden />
        </button>
      </header>
      <div key={name} className="flex-1 overflow-y-auto px-5 pb-6">
        <Markdown
          text={source.text}
          cited={isSection ? [source.start, source.end] : undefined}
          document={name}
          onOpenSource={onOpenSource}
        />
      </div>
    </aside>
  );
}
