import type { UIMessage } from 'ai';
import { z } from 'zod';
import type { WeatherQuery, WeatherToolOutput } from './weather.js';

/**
 * A chat message as stored in the database and rendered by the web app.
 * The getWeather tool part carries the full chart data; the model only sees a summary of it.
 */
export type WeatherChatMessage = UIMessage<
  never,
  never,
  { getWeather: { input: WeatherQuery; output: WeatherToolOutput } }
>;

export const MAX_MESSAGE_LENGTH = 2000;

/**
 * Body of POST /api/chat. The client sends only its new message; the history comes from the
 * database. Only text parts are accepted, so a client cannot forge tool results.
 */
export const ChatRequest = z.object({
  chatId: z.uuid(),
  message: z.object({
    id: z.string().min(1).max(100),
    role: z.literal('user'),
    parts: z
      .array(z.object({ type: z.literal('text'), text: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH) }))
      .length(1),
  }),
});
export type ChatRequest = z.infer<typeof ChatRequest>;

/** An item of the sidebar list (GET /api/chats), most recently active first. */
export const ChatSummary = z.object({
  id: z.uuid(),
  title: z.string(),
  updatedAt: z.iso.datetime(),
});
export type ChatSummary = z.infer<typeof ChatSummary>;

export const ChatList = z.object({ chats: z.array(ChatSummary) });
export type ChatList = z.infer<typeof ChatList>;

/**
 * Body of GET /api/chats/:id. The server has already checked the messages against the current
 * message and tool schemas (AI SDK validation), so the client only checks that they are objects.
 */
export const ChatDetail = z.object({
  id: z.uuid(),
  title: z.string(),
  messages: z.array(z.custom<WeatherChatMessage>((value) => typeof value === 'object' && value !== null)),
});
export type ChatDetail = z.infer<typeof ChatDetail>;

const TITLE_MAX_LENGTH = 60;

/**
 * A chat is titled after its first message, on one line and cut to fit the sidebar.
 * Shared so the sidebar can show the title before the server has answered.
 */
export function chatTitle(text: string): string {
  const oneLine = text.replace(/\s+/g, ' ').trim();
  return oneLine.length <= TITLE_MAX_LENGTH ? oneLine : oneLine.slice(0, TITLE_MAX_LENGTH - 1).trimEnd() + '…';
}
