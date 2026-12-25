import {
  ChevronRight,
  ExternalLink,
  FileText,
  Menu,
  MessageSquare,
  PanelLeft,
  RefreshCw,
  SquarePen,
  Trash2,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import type { Chat } from "./useChats";

type Props = {
  documents: string[];
  chats: Chat[];
  activeId: string | null;
  onOpenChat: (id: string | null) => void; // null: a new chat
  onDeleteChat: (id: string) => void;
  onReload: () => void;
  onOpenSource: (ref: string) => void;
};

const LINKS = [
  { name: "marko on GitHub", url: "https://github.com/larswaechter/marko" },
  { name: "Built with headingway", url: "https://github.com/larswaechter/headingway" },
];

const WHEN_CLOSED_HIDDEN = "md:group-data-closed/nav:hidden";

/** Closed, it is a thin bar with icons. The browser remembers that.
 * On small screens it is a row above the chat, and a menu button shows the lists. */
export function Sidebar(props: Props) {
  const { documents, chats, activeId, onOpenChat, onDeleteChat, onReload, onOpenSource } = props;
  const [closed, setClosed] = useState(localStorage.getItem("sidebar") === "closed");
  const [menuOpen, setMenuOpen] = useState(false); // on small screens
  const label = closed ? "Open sidebar" : "Close sidebar";

  function toggle() {
    localStorage.setItem("sidebar", closed ? "open" : "closed");
    setClosed(!closed);
  }

  return (
    <nav
      data-closed={closed || undefined}
      className="group/nav flex shrink-0 flex-wrap items-center gap-1 px-3 py-2 md:w-64 md:flex-col md:flex-nowrap md:items-stretch md:py-4 md:data-closed:w-16"
    >
      <div className="flex flex-1 items-center md:mb-4 md:flex-none">
        <h1
          className={`flex flex-1 items-center gap-2 px-3 text-xl font-bold tracking-tight ${WHEN_CLOSED_HIDDEN}`}
        >
          <img src="/favicon.svg" alt="" className="size-6" />
          marko
        </h1>
        <button
          type="button"
          title={label}
          aria-label={label}
          aria-expanded={!closed}
          onClick={toggle}
          className="hidden cursor-pointer rounded-xl px-3 py-2 hover:bg-neutral-200/60 md:block dark:hover:bg-neutral-800"
        >
          <PanelLeft size={16} aria-hidden />
        </button>
      </div>
      <SidebarButton
        title="New chat"
        icon={<SquarePen size={16} aria-hidden />}
        onClick={() => {
          onOpenChat(null);
          setMenuOpen(false);
        }}
      >
        New chat
      </SidebarButton>
      <SidebarButton
        title="Reload docs"
        icon={<RefreshCw size={16} aria-hidden />}
        onClick={onReload}
        iconOnSmallScreens
      >
        Reload docs
      </SidebarButton>
      <button
        type="button"
        title="Chats and docs"
        aria-label="Chats and docs"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(!menuOpen)}
        className="cursor-pointer rounded-xl px-3 py-2.5 hover:bg-neutral-200/60 md:hidden dark:hover:bg-neutral-800"
      >
        <Menu size={16} aria-hidden />
      </button>

      <div
        className={`mt-3 min-h-0 overflow-y-auto max-md:max-h-[60dvh] max-md:basis-full md:block ${menuOpen ? "" : "hidden"} ${WHEN_CLOSED_HIDDEN}`}
      >
        <Group name="Chats" count={chats.length}>
          {chats.map(({ id, turns }) => (
            <div key={id} className="group relative grid grid-cols-1">
              <SidebarButton
                title={turns[0].question}
                icon={<MessageSquare size={16} aria-hidden />}
                active={id === activeId}
                onClick={() => {
                  onOpenChat(id);
                  setMenuOpen(false);
                }}
              >
                {turns[0].question}
              </SidebarButton>
              <button
                type="button"
                title="Delete chat"
                aria-label={`Delete chat: ${turns[0].question}`}
                onClick={() => confirm("Delete this chat?") && onDeleteChat(id)}
                className="absolute inset-y-1 right-1 cursor-pointer rounded-lg bg-neutral-200 px-2 group-hover:opacity-100 md:opacity-0 focus-visible:opacity-100 dark:bg-neutral-700"
              >
                <Trash2 size={14} aria-hidden />
              </button>
            </div>
          ))}
        </Group>
        <Group name="Your docs" count={documents.length}>
          {documents.map((name) => (
            <SidebarButton
              key={name}
              title={name}
              icon={<FileText size={16} aria-hidden />}
              onClick={() => {
                onOpenSource(name);
                setMenuOpen(false);
              }}
            >
              {name}
            </SidebarButton>
          ))}
        </Group>
      </div>

      <div className={`mt-auto hidden shrink-0 pt-4 md:block ${WHEN_CLOSED_HIDDEN}`}>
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

/** A list that folds. The browser remembers whether it was open. */
function Group({ name, count, children }: { name: string; count: number; children: ReactNode }) {
  const key = `folded: ${name}`;
  const [open, setOpen] = useState(localStorage.getItem(key) === null);
  if (count === 0) return null;
  return (
    <details
      open={open}
      onToggle={(event) => {
        const nowOpen = event.currentTarget.open;
        setOpen(nowOpen);
        if (nowOpen) localStorage.removeItem(key);
        else localStorage.setItem(key, "yes");
      }}
      className="group/list pt-2"
    >
      <summary className="flex cursor-pointer list-none items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-medium text-neutral-500 hover:bg-neutral-200/60 dark:text-neutral-400 dark:hover:bg-neutral-800 [&::-webkit-details-marker]:hidden">
        <span className="flex-1">
          {name} ({count})
        </span>
        <ChevronRight size={14} aria-hidden className="group-open/list:rotate-90" />
      </summary>
      <div className="grid grid-cols-1">{children}</div>
    </details>
  );
}

function SidebarButton(props: {
  icon: ReactNode;
  children: string;
  onClick: () => void;
  active?: boolean;
  title?: string;
  iconOnSmallScreens?: boolean;
}) {
  return (
    <button
      type="button"
      title={props.title}
      aria-current={props.active}
      onClick={props.onClick}
      className="flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm hover:bg-neutral-200/60 aria-[current=true]:bg-neutral-200/60 md:w-full dark:hover:bg-neutral-800 dark:aria-[current=true]:bg-neutral-800 [&>svg]:shrink-0"
    >
      {props.icon}
      <span
        className={`truncate ${WHEN_CLOSED_HIDDEN} ${props.iconOnSmallScreens ? "max-md:sr-only" : ""}`}
      >
        {props.children}
      </span>
    </button>
  );
}
