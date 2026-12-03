import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useMatch } from 'react-router';
import { HttpError } from '../lib/api';
import { chatQuery } from '../lib/chats';
import { ChatView } from './ChatView';
import { loadWeatherChart } from './weather/WeatherCard';

/**
 * `/` is a new chat, `/c/:chatId` an existing one. Both render here rather than through two
 * <Route>s, so that the URL change after a new chat's first message (`/` → `/c/<id>`, see
 * ChatView) can't remount the chat and lose the answer being streamed: the chat is keyed by its
 * id, which doesn't change.
 */
export function ChatScreen() {
  const routeChatId = useMatch('/c/:chatId')?.params.chatId;
  const onNewChatPage = useMatch('/') !== null;
  const newChatId = useNewChatId(onNewChatPage);

  if (!routeChatId && !onNewChatPage) return <Navigate to="/" replace />;
  const chatId = routeChatId ?? newChatId;
  return <Chat key={chatId} chatId={chatId} isNew={!routeChatId} />;
}

/** The browser picks a new chat's id; each visit to `/` gets a new one (a new history entry key). */
function useNewChatId(onNewChatPage: boolean): string {
  const { key } = useLocation();
  const [draft, setDraft] = useState(() => ({ key, id: crypto.randomUUID() }));
  if (onNewChatPage && draft.key !== key) {
    const next = { key, id: crypto.randomUUID() };
    setDraft(next);
    return next.id;
  }
  return draft.id;
}

function Chat({ chatId, isNew }: { chatId: string; isNew: boolean }) {
  // Decided once: a chat started here has nothing to load, even after its URL becomes /c/<id>.
  const [startedHere] = useState(isNew);
  const chat = useQuery({ ...chatQuery(chatId), enabled: !startedHere });

  useEffect(() => {
    // Saved answers usually hold charts: fetch their code alongside the messages.
    if (!startedHere) void loadWeatherChart();
  }, [startedHere]);

  if (startedHere) return <ChatView chatId={chatId} initialMessages={[]} />;
  if (chat.isSuccess) return <ChatView chatId={chatId} initialMessages={chat.data.messages} />;

  if (chat.isError) {
    const missing = chat.error instanceof HttpError && chat.error.status === 404;
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
        <p>{missing ? 'Cette conversation n’existe pas ou a été supprimée.' : 'La conversation n’a pas pu être chargée.'}</p>
        {missing ? (
          <Link to="/" className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium dark:border-zinc-700">
            Nouvelle conversation
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => void chat.refetch()}
            className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium dark:border-zinc-700"
          >
            Réessayer
          </button>
        )}
      </main>
    );
  }

  return (
    <main className="flex flex-1 items-center justify-center">
      <p className="animate-pulse text-sm text-zinc-500 dark:text-zinc-400">Chargement de la conversation…</p>
    </main>
  );
}
