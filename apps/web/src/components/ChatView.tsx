import { useChat } from '@ai-sdk/react';
import type { WeatherChatMessage } from '@app/shared';
import { useQueryClient } from '@tanstack/react-query';
import { APICallError, DefaultChatTransport } from 'ai';
import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { chatListQuery, chatPath, touchChat } from '../lib/chats';
import { ChatInput } from './ChatInput';
import { ChatMessage, hasVisibleContent } from './ChatMessage';
import { loadWeatherChart } from './weather/WeatherCard';

// The server keeps the history: only the new message is sent.
const transport = new DefaultChatTransport<WeatherChatMessage>({
  api: '/api/chat',
  prepareSendMessagesRequest: ({ id, messages }) => ({ body: { chatId: id, message: messages.at(-1) } }),
});

const STICK_TO_BOTTOM_PX = 80;

const EXAMPLE_QUESTIONS = [
  'Quelle température fera-t-il à Lyon cette semaine ?',
  'Compare la pluie à Paris et à Marseille ces trois derniers jours.',
  'Le vent à Brest demain, heure par heure.',
  'Ensoleillement à Nice et à Lille sur les 10 prochains jours.',
];

type Props = {
  chatId: string;
  initialMessages: WeatherChatMessage[];
};

export function ChatView({ chatId, initialMessages }: Props) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const { messages, sendMessage, status, stop, error, regenerate } = useChat<WeatherChatMessage>({
    id: chatId,
    messages: initialMessages,
    transport,
    throttle: 50,
    // Also called when the answer was stopped or failed: the chat may exist on the server anyway.
    onFinish: () => void queryClient.invalidateQueries({ queryKey: chatListQuery.queryKey }),
  });

  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages, status, error]);

  const busy = status === 'submitted' || status === 'streaming';
  const last = messages.at(-1);
  const answerMissing = last?.role !== 'assistant' || !hasVisibleContent(last);
  const waiting = busy && answerMissing;
  const interrupted = !busy && !error && messages.length > 0 && answerMissing;

  function send(text: string) {
    stickToBottom.current = true;
    void loadWeatherChart(); // a chart usually follows: fetch its code while the model works
    // A new chat gets its own URL with its first message (replacing `/` in the history), so a
    // reload or the back button finds it. ChatScreen keeps this component mounted across the change.
    if (pathname !== chatPath(chatId)) void navigate(chatPath(chatId), { replace: true });
    touchChat(queryClient, chatId, text);
    void sendMessage({ text });
  }

  const input = <ChatInput onSubmit={send} busy={busy} onStop={() => void stop()} autoFocus />;

  if (messages.length === 0) {
    return (
      <main className="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 py-8">
        {/* my-auto rather than justify-center: centred, yet scrollable when taller than the screen */}
        <div className="my-auto w-full max-w-2xl space-y-6">
          <h1 className="text-center text-2xl font-semibold">Quelle météo voulez-vous explorer&nbsp;?</h1>
          {input}
          <ul aria-label="Exemples de questions" className="grid gap-2 sm:grid-cols-2">
            {EXAMPLE_QUESTIONS.map((question) => (
              <li key={question} className="flex">
                <button
                  type="button"
                  onClick={() => send(question)}
                  className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-left text-sm text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-zinc-700 dark:hover:bg-zinc-900"
                >
                  {question}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-w-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < STICK_TO_BOTTOM_PX;
        }}
        className="flex-1 overflow-y-auto"
      >
        <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
          {messages.map((message) =>
            message.role === 'assistant' && !hasVisibleContent(message) ? null : (
              <ChatMessage key={message.id} message={message} streaming={busy && message === last} />
            ),
          )}
          {waiting && <p className="animate-pulse text-sm text-zinc-500 dark:text-zinc-400">Réflexion en cours…</p>}
          {interrupted && <p className="text-sm text-zinc-500 dark:text-zinc-400">Réponse interrompue.</p>}
          {error && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200"
            >
              {errorText(error)}
              <button
                type="button"
                onClick={() => void regenerate()}
                className="rounded-md border border-current px-2 py-0.5 font-medium"
              >
                Réessayer
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="border-t border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <div className="mx-auto max-w-3xl">{input}</div>
      </div>
    </main>
  );
}

function errorText(error: Error): string {
  if (APICallError.isInstance(error) && error.statusCode === 429) {
    return 'Trop de questions en peu de temps. Réessayez dans une minute.';
  }
  return 'La réponse n’a pas pu aboutir.';
}
