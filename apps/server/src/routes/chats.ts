import type { ChatDetail, ChatList } from '@app/shared';
import { Router, type Response } from 'express';
import { z } from 'zod';
import { currentUserId } from '../auth.js';
import { deleteChat, findChat, listChats, loadMessages } from '../chat/store.js';
import { keepValid } from '../chat/validate.js';

const ChatId = z.uuid();

export const chatsRouter = Router();

chatsRouter.get('/chats', async (_req, res) => {
  const chats = await listChats(currentUserId(res));
  const body: ChatList = { chats: chats.map((c) => ({ ...c, updatedAt: c.updatedAt.toISOString() })) };
  res.json(body);
});

chatsRouter.get('/chats/:id', async (req, res) => {
  const chatId = ChatId.safeParse(req.params.id);
  const chat = chatId.success ? await findChat(chatId.data, currentUserId(res)) : null;
  if (!chatId.success || !chat) return notFound(res);

  const body: ChatDetail = { id: chatId.data, title: chat.title, messages: await keepValid(await loadMessages(chatId.data)) };
  res.json(body);
});

chatsRouter.delete('/chats/:id', async (req, res) => {
  const chatId = ChatId.safeParse(req.params.id);
  const deleted = chatId.success && (await deleteChat(chatId.data, currentUserId(res)));
  if (!deleted) return notFound(res);
  res.status(204).end();
});

/** Someone else's chat gets the same answer as a missing one, so ids can't be probed. */
function notFound(res: Response) {
  res.status(404).json({ error: 'Chat not found' });
}
