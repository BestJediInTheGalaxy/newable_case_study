import type { WeatherChatMessage } from '@app/shared';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db/client.js';
import { chats, messages } from '../db/schema.js';

/** The sidebar shows the latest chats only: there is no pagination yet. */
const CHAT_LIST_LIMIT = 100;

/** The user's chats, most recently active first. */
export async function listChats(userId: string): Promise<Array<{ id: string; title: string; updatedAt: Date }>> {
  return db
    .select({ id: chats.id, title: chats.title, updatedAt: chats.updatedAt })
    .from(chats)
    .where(eq(chats.userId, userId))
    .orderBy(desc(chats.updatedAt))
    .limit(CHAT_LIST_LIMIT);
}

/** The chat if it exists and belongs to the user. */
export async function findChat(chatId: string, userId: string): Promise<{ title: string } | null> {
  const [chat] = await db
    .select({ title: chats.title })
    .from(chats)
    .where(and(eq(chats.id, chatId), eq(chats.userId, userId)));
  return chat ?? null;
}

/** Deletes the chat and its messages (ON DELETE CASCADE). False when the user has no such chat. */
export async function deleteChat(chatId: string, userId: string): Promise<boolean> {
  const deleted = await db
    .delete(chats)
    .where(and(eq(chats.id, chatId), eq(chats.userId, userId)))
    .returning({ id: chats.id });
  return deleted.length > 0;
}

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

/**
 * Stored messages, oldest first. Not validated yet: rows written by older code may not match
 * the current schemas (see `keepValid`).
 */
export async function loadMessages(chatId: string): Promise<Array<{ id: string; role: string; parts: unknown }>> {
  return db
    .select({ id: messages.id, role: messages.role, parts: messages.parts })
    .from(messages)
    .where(eq(messages.chatId, chatId))
    .orderBy(asc(messages.createdAt));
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
