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
