import { chatTitle, type ChatSummary } from '@app/shared';
import { QueryClient, queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { deleteChat, fetchChat, fetchChats, HttpError } from './api';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // A missing chat won't appear by asking again.
      retry: (failures, error) => !(error instanceof HttpError && error.status === 404) && failures < 2,
    },
  },
});

/** The sidebar list. Refreshed after each answer, and when the tab gets the focus back. */
export const chatListQuery = queryOptions({
  queryKey: ['chats'],
  queryFn: ({ signal }) => fetchChats(signal),
});

/**
 * A chat's messages, used once as the starting point of `useChat`, which owns them from then on.
 * Fetched fresh each time the chat is opened (gcTime 0) and never refetched while it is open.
 */
export const chatQuery = (id: string) =>
  queryOptions({
    queryKey: ['chat', id],
    queryFn: ({ signal }) => fetchChat(id, signal),
    staleTime: Infinity,
    gcTime: 0,
  });

export const chatPath = (id: string) => `/c/${id}`;

/**
 * On send, moves the chat to the top of the list, or adds it with the title the server will
 * give it, so the sidebar doesn't wait for the answer. The list is refetched when it ends.
 */
export function touchChat(client: QueryClient, id: string, text: string) {
  client.setQueryData(chatListQuery.queryKey, (chats = []) => {
    const title = chats.find((c) => c.id === id)?.title ?? chatTitle(text);
    const touched: ChatSummary = { id, title, updatedAt: new Date().toISOString() };
    return [touched, ...chats.filter((c) => c.id !== id)];
  });
}

/** Optimistic delete: the chat leaves the list at once, and comes back if the server refuses. */
export function useDeleteChat() {
  const client = useQueryClient();
  const { queryKey } = chatListQuery;

  return useMutation({
    mutationFn: deleteChat,
    onMutate: async (id) => {
      await client.cancelQueries({ queryKey });
      const previous = client.getQueryData(queryKey);
      client.setQueryData(queryKey, (chats) => chats?.filter((c) => c.id !== id));
      return { previous };
    },
    onError: (_error, _id, context) => {
      if (context?.previous) client.setQueryData(queryKey, context.previous);
    },
    onSettled: () => client.invalidateQueries({ queryKey }),
  });
}
