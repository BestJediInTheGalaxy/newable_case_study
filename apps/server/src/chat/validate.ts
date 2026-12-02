import type { WeatherChatMessage } from '@app/shared';
import { safeValidateUIMessages } from 'ai';
import { tools } from '../ai/tools.js';

/**
 * Stored messages that still match the current message and tool schemas. A message written by
 * older code that no longer matches is skipped (and logged) rather than breaking the whole chat:
 * the client would fail to render it, and the model call would be rejected.
 */
export async function keepValid(messages: unknown[]): Promise<WeatherChatMessage[]> {
  const valid: WeatherChatMessage[] = [];
  for (const message of messages) {
    const result = await safeValidateUIMessages<WeatherChatMessage>({ messages: [message], tools });
    if (result.success) {
      valid.push(result.data[0]!);
    } else {
      const id = (message as { id?: unknown }).id;
      console.warn(`[chat] skipping stored message ${String(id)}, it no longer matches the schemas:`, result.error.message);
    }
  }
  return valid;
}
