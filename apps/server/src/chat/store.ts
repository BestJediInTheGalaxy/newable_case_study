import type { WeatherChatMessage } from '@app/shared';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { chats, messages } from '../db/schema.js';

/**
 * Creates the chat on its first message (the browser picks the id), or checks that the
 * user owns it. Returns null when the chat belongs to someone else.
 */
export async function openChat(chatId: string, userId: string, title: string): Promise<{ created: boolean } | null> {
  const inserted = await db
    .insert(chats)
    .values({ id: chatId, userId, title })
    .onConflictDoNothing()
    .returning({ id: chats.id });
  if (inserted.length > 0) return { created: true };

  const [chat] = await db.select({ userId: chats.userId }).from(chats).where(eq(chats.id, chatId));
  return chat?.userId === userId ? { created: false } : null;
}

/** Stored messages, oldest first. Not validated yet: their schema may be older than the code. */
export async function loadMessages(chatId: string): Promise<unknown[]> {
  const rows = await db
    .select({ id: messages.id, role: messages.role, parts: messages.parts })
    .from(messages)
    .where(eq(messages.chatId, chatId))
    .orderBy(asc(messages.createdAt));
  return rows;
}

export async function saveMessage(chatId: string, message: WeatherChatMessage): Promise<void> {
  await db
    .insert(messages)
    .values({ id: message.id, chatId, role: message.role, parts: message.parts })
    .onConflictDoUpdate({ target: [messages.chatId, messages.id], set: { parts: message.parts } });
  await touchChat(chatId);
}

export async function deleteMessages(chatId: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await db.delete(messages).where(and(eq(messages.chatId, chatId), inArray(messages.id, ids)));
}

/** The chat list is sorted by last activity. */
async function touchChat(chatId: string): Promise<void> {
  await db.update(chats).set({ updatedAt: sql`now()` }).where(eq(chats.id, chatId));
}
