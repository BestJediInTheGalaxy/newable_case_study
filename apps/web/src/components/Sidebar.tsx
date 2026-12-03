import type { ChatSummary } from '@app/shared';
import { useQuery } from '@tanstack/react-query';
import { Link, NavLink, useMatch, useNavigate } from 'react-router';
import { chatListQuery, chatPath, useDeleteChat } from '../lib/chats';
import { HealthBadge } from './HealthBadge';

export function Sidebar() {
  const chats = useQuery(chatListQuery);

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
      <Link
        to="/"
        className="rounded-lg border border-zinc-300 px-3 py-2 text-left text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
      >
        + Nouvelle conversation
      </Link>
      <nav aria-label="Conversations" className="mt-4 -mx-1 flex-1 overflow-y-auto px-1">
        {chats.isError ? (
          <Hint>Impossible de charger les conversations.</Hint>
        ) : chats.data?.length === 0 ? (
          <Hint>Aucune conversation pour l’instant</Hint>
        ) : (
          <ul className="space-y-0.5">
            {chats.data?.map((chat) => <ChatLink key={chat.id} chat={chat} />)}
          </ul>
        )}
      </nav>
      <HealthBadge />
    </aside>
  );
}

function ChatLink({ chat }: { chat: ChatSummary }) {
  const isOpen = useMatch(chatPath(chat.id)) !== null;
  const navigate = useNavigate();
  const remove = useDeleteChat();

  return (
    <li className="group relative">
      <NavLink
        to={chatPath(chat.id)}
        title={chat.title}
        className={({ isActive }) =>
          `block truncate rounded-lg py-1.5 pr-8 pl-2 text-sm ${
            isActive ? 'bg-zinc-200 font-medium dark:bg-zinc-800' : 'hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
          }`
        }
      >
        {chat.title}
      </NavLink>
      <button
        type="button"
        aria-label={`Supprimer « ${chat.title} »`}
        title="Supprimer"
        onClick={() => {
          remove.mutate(chat.id);
          if (isOpen) void navigate('/');
        }}
        className="absolute top-1/2 right-1 -translate-y-1/2 rounded-md p-1 text-zinc-500 opacity-0 group-hover:opacity-100 hover:bg-zinc-300 hover:text-zinc-900 focus-visible:opacity-100 dark:hover:bg-zinc-700 dark:hover:text-zinc-100"
      >
        <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5 fill-none stroke-current stroke-[1.5]">
          <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.5 8.5h6l.5-8.5M7 7v4M9 7v4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </li>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return <p className="px-1 text-xs text-zinc-500 dark:text-zinc-400">{children}</p>;
}
