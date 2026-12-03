import type { WeatherChatMessage } from '@app/shared';
import { memo } from 'react';
import { errorText } from '../lib/format';
import { WeatherCard } from './weather/WeatherCard';

type Part = WeatherChatMessage['parts'][number];
type WeatherPart = Extract<Part, { type: 'tool-getWeather' }>;

type Props = {
  message: WeatherChatMessage;
  /** False once the answer has ended, including when the user stopped it mid-way. */
  streaming: boolean;
};

export const ChatMessage = memo(function ChatMessage({ message, streaming }: Props) {
  if (message.role === 'user') {
    const text = message.parts.map((p) => (p.type === 'text' ? p.text : '')).join('');
    return (
      <div className="flex justify-end">
        <p className="max-w-[85%] rounded-2xl bg-zinc-100 px-4 py-2 whitespace-pre-wrap dark:bg-zinc-800">{text}</p>
      </div>
    );
  }

  // When the model retried after a refused request and got data, the refusal is just noise.
  const hasChart = message.parts.some((p) => p.type === 'tool-getWeather' && p.state === 'output-available' && p.output.ok);

  return (
    <div className="space-y-3">
      {message.parts.map((part, i) => {
        if (part.type === 'text') {
          return part.text ? (
            <p key={i} className="leading-relaxed whitespace-pre-wrap">
              {part.text}
            </p>
          ) : null;
        }
        if (part.type === 'tool-getWeather') {
          return <WeatherToolPart key={part.toolCallId} part={part} hideFailure={hasChart} streaming={streaming} />;
        }
        return null;
      })}
    </div>
  );
});

type PartProps = { part: WeatherPart; hideFailure: boolean; streaming: boolean };

function WeatherToolPart({ part, hideFailure, streaming }: PartProps) {
  if (hideFailure && (part.state === 'output-error' || (part.state === 'output-available' && !part.output.ok))) {
    return null;
  }
  switch (part.state) {
    case 'input-streaming':
    case 'input-available':
      if (!streaming) return <Notice>Réponse interrompue.</Notice>;
      return (
        <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-zinc-300 text-sm text-zinc-500 dark:text-zinc-400 dark:border-zinc-700">
          <span className="animate-pulse">Récupération des données météo…</span>
        </div>
      );
    case 'output-available':
      return part.output.ok ? (
        <WeatherCard id={part.toolCallId} result={part.output.result} />
      ) : (
        <Notice>Pas de graphique&nbsp;: {errorText(part.output.error)}</Notice>
      );
    case 'output-error':
      return <Notice>Les données météo n’ont pas pu être récupérées.</Notice>;
    default:
      return null;
  }
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg bg-zinc-50 px-3 py-2 text-sm text-zinc-500 dark:text-zinc-400 dark:bg-zinc-900">{children}</p>
  );
}

/** True once the assistant message shows something: text or a weather part. */
export function hasVisibleContent(message: WeatherChatMessage): boolean {
  return message.parts.some((p) => (p.type === 'text' && p.text.length > 0) || p.type === 'tool-getWeather');
}
