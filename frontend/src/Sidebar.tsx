import { ExternalLink, FileText, RefreshCw, SquarePen } from "lucide-react";
import type { ReactNode } from "react";

type Props = {
  documents: string[];
  busy: boolean;
  onNewChat: () => void;
  onReload: () => void;
  onOpenSource: (ref: string) => void;
};

const LINKS = [
  { name: "marko on GitHub", url: "https://github.com/larswaechter/marko" },
  { name: "Built with headingway", url: "https://github.com/larswaechter/headingway" },
];

/** On small screens only the two buttons show, in a row above the chat. */
export function Sidebar({ documents, busy, onNewChat, onReload, onOpenSource }: Props) {
  return (
    <nav className="flex shrink-0 items-center gap-1 px-3 py-2 md:w-64 md:flex-col md:items-stretch md:py-4">
      <h1 className="flex-1 px-3 text-xl font-bold tracking-tight md:mb-4 md:flex-none">marko</h1>
      <SidebarButton icon={<SquarePen size={16} aria-hidden />} disabled={busy} onClick={onNewChat}>
        New chat
      </SidebarButton>
      <SidebarButton icon={<RefreshCw size={16} aria-hidden />} onClick={onReload}>
        Reload docs
      </SidebarButton>

      {documents.length > 0 && (
        <div className="mt-5 hidden min-h-0 flex-col md:flex">
          <h2 className="px-3 pb-1 text-xs font-medium text-neutral-500 dark:text-neutral-400">
            Your docs ({documents.length})
          </h2>
          <div className="overflow-y-auto">
            {documents.map((name) => (
              <SidebarButton
                key={name}
                title={name}
                icon={<FileText size={16} aria-hidden />}
                onClick={() => onOpenSource(name)}
              >
                {name}
              </SidebarButton>
            ))}
          </div>
        </div>
      )}

      <div className="mt-auto hidden shrink-0 pt-4 md:block">
        {LINKS.map(({ name, url }) => (
          <a
            key={url}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-neutral-600 hover:bg-neutral-200/60 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            <ExternalLink size={16} aria-hidden />
            {name}
          </a>
        ))}
      </div>
    </nav>
  );
}

function SidebarButton(props: {
  icon: ReactNode;
  children: string;
  onClick: () => void;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      title={props.title}
      disabled={props.disabled}
      onClick={props.onClick}
      className="flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm hover:bg-neutral-200/60 disabled:cursor-default disabled:opacity-40 md:w-full dark:hover:bg-neutral-800 [&>svg]:shrink-0"
    >
      {props.icon}
      <span className="truncate">{props.children}</span>
    </button>
  );
}
