import type { Element, ElementContent, Root, RootContent } from "hast";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Props = {
  text: string;
  onOpenSource: (ref: string) => void;
  /** The first and last line of the cited section, to highlight it. */
  cited?: [number, number];
};

/**
 * Markdown from the model or from a document. react-markdown shows HTML as text, so neither
 * can run a script. Images are off because loading one could send data to another server.
 */
export function Markdown({ text, onOpenSource, cited }: Props) {
  return (
    <div className="prose prose-neutral dark:prose-invert max-w-none wrap-anywhere prose-h1:text-xl prose-h2:mt-6 prose-h2:text-lg prose-code:rounded-full prose-code:bg-neutral-100 prose-code:px-2 prose-code:py-0.5 prose-code:font-normal prose-code:before:content-none prose-code:after:content-none dark:prose-code:bg-neutral-800 prose-pre:rounded-2xl [&_table]:wrap-normal [&_pre_code]:bg-transparent [&_pre_code]:p-0">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={cited ? [[highlight, ...cited]] : []}
        disallowedElements={["img"]}
        components={{
          a({ href = "", children }) {
            if (!URL.canParse(href, location.origin)) return <span>{children}</span>;
            const url = new URL(href, location.origin);
            if (url.origin !== location.origin) {
              return (
                <a href={href} target="_blank" rel="noopener noreferrer">
                  {children}
                </a>
              );
            }
            const ref = url.pathname === "/api/source" && url.searchParams.get("ref");
            if (ref) return <SourceButton sourceRef={ref} onOpen={onOpenSource} />;
            return <span>{children}</span>; // a relative link between docs leads nowhere here
          },
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

/** Wraps the blocks that start on these lines in one element, which the page scrolls to. */
function highlight(start: number, end: number) {
  return (tree: Root) => {
    const inside = (node: RootContent) => {
      const line = node.position?.start.line;
      return line !== undefined && line >= start && line <= end;
    };
    const first = tree.children.findIndex(inside);
    if (first === -1) return;
    const last = tree.children.findLastIndex(inside);
    const children = tree.children.slice(first, last + 1) as ElementContent[];
    const section: Element = {
      type: "element",
      tagName: "section",
      properties: {
        id: "cited",
        className: [
          "-mx-3 scroll-mt-2 rounded-2xl bg-emerald-50 px-3 py-1 dark:bg-emerald-950/50 [&>:first-child]:mt-2",
        ],
      },
      children,
    };
    tree.children.splice(first, children.length, section);
  };
}

type SourceButtonProps = { sourceRef: string; onOpen: (ref: string) => void };

export function SourceButton({ sourceRef, onOpen }: SourceButtonProps) {
  return (
    <button
      type="button"
      onClick={() => onOpen(sourceRef)}
      className="cursor-pointer rounded-2xl bg-emerald-50 px-2.5 py-0.5 text-left text-[0.8125rem] font-medium text-emerald-700 wrap-anywhere hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-300 dark:hover:bg-emerald-900"
    >
      {sourceRef}
    </button>
  );
}
