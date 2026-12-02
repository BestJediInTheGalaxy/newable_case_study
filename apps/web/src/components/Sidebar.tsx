import { HealthBadge } from './HealthBadge';

export function Sidebar({ onNewChat }: { onNewChat: () => void }) {
  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
      <button
        type="button"
        onClick={onNewChat}
        className="rounded-lg border border-zinc-300 px-3 py-2 text-left text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
      >
        + Nouvelle conversation
      </button>
      <nav className="mt-4 flex-1 overflow-y-auto">
        <p className="px-1 text-xs text-zinc-500">Aucune conversation pour l’instant</p>
      </nav>
      <HealthBadge />
    </aside>
  );
}
