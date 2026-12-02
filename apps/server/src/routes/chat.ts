import { ChatRequest, type WeatherChatMessage } from '@app/shared';
import {
  consumeStream,
  convertToModelMessages,
  createIdGenerator,
  isStepCount,
  pipeUIMessageStreamToResponse,
  safeValidateUIMessages,
  streamText,
  toUIMessageStream,
} from 'ai';
import { Router } from 'express';
import { z } from 'zod';
import { buildInstructions } from '../ai/instructions.js';
import { chatModel } from '../ai/model.js';
import { tools } from '../ai/tools.js';
import { keepFirstTextPerStep } from '../ai/transforms.js';
import { currentUserId } from '../auth.js';
import { deleteMessages, loadMessages, openChat, saveMessage } from '../chat/store.js';
import { titleFrom } from '../chat/title.js';

/** Older messages stay in the database and on screen, but are not sent to the model. */
const MODEL_HISTORY_LENGTH = 20;
/** A tool call, a possible retry after a tool error, and the answer. */
const MAX_STEPS = 4;
const STREAM_ERROR_MESSAGE = 'Une erreur est survenue. Réessayez dans un instant.';

const generateMessageId = createIdGenerator({ prefix: 'msg', size: 16 });

export const chatRouter = Router();

chatRouter.post('/chat', async (req, res) => {
  const parsed = ChatRequest.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request', details: z.flattenError(parsed.error).fieldErrors });
    return;
  }
  const { chatId } = parsed.data;
  const message: WeatherChatMessage = parsed.data.message;
  const text = parsed.data.message.parts[0]!.text;

  const chat = await openChat(chatId, currentUserId(req), titleFrom(text));
  if (!chat) {
    res.status(404).json({ error: 'Chat not found' });
    return;
  }

  const history = chat.created ? [] : await historyBefore(chatId, message);
  await saveMessage(chatId, message);
  const conversation = await validated([...history, message]);

  const result = streamText({
    model: chatModel(),
    instructions: buildInstructions(),
    messages: await convertToModelMessages(conversation.slice(-MODEL_HISTORY_LENGTH), {
      tools,
      // An answer cut short (stream error) can leave a tool call without its result.
      ignoreIncompleteToolCalls: true,
    }),
    tools,
    stopWhen: isStepCount(MAX_STEPS),
    experimental_transform: () => keepFirstTextPerStep<typeof tools>(),
  });

  const stream = toUIMessageStream<typeof tools, WeatherChatMessage>({
    stream: result.stream,
    tools,
    originalMessages: conversation,
    generateMessageId,
    // The model's reasoning (in English) is neither shown nor stored: it is most of the stream.
    sendReasoning: false,
    onEnd: async ({ responseMessage }) => {
      if (responseMessage.parts.length === 0) return;
      try {
        await saveMessage(chatId, responseMessage);
      } catch (error) {
        console.error('[chat] could not save the answer:', error);
      }
    },
    onError: (error) => {
      console.error('[chat] stream error:', error);
      return STREAM_ERROR_MESSAGE;
    },
  });

  // The client can leave before the end (closed tab, lost network), which cancels its stream.
  // A second branch is always read to the end, so the answer is still generated and saved.
  const [toClient, toServer] = stream.tee();
  void consumeStream({ stream: toServer });
  await pipeUIMessageStreamToResponse({ response: res, stream: toClient });
});

/**
 * Stored messages that come before the new one. When the client re-sends a message it already
 * sent (retry after an error), what was answered after it is dropped.
 */
async function historyBefore(chatId: string, message: WeatherChatMessage): Promise<unknown[]> {
  const stored = await loadMessages(chatId);
  const index = stored.findIndex((m) => (m as { id: string }).id === message.id);
  if (index === -1) return stored;

  await deleteMessages(
    chatId,
    stored.slice(index + 1).map((m) => (m as { id: string }).id),
  );
  return stored.slice(0, index);
}

/** Checks stored messages against the current tool schemas. If they no longer match, starts over from the new message. */
async function validated(messages: unknown[]): Promise<WeatherChatMessage[]> {
  const result = await safeValidateUIMessages<WeatherChatMessage>({ messages, tools });
  if (result.success) return result.data;

  console.error('[chat] stored messages do not match the current schemas; sending only the new message:', result.error);
  return messages.slice(-1) as WeatherChatMessage[];
}
