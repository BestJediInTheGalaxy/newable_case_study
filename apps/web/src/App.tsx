import { useState } from 'react';
import { ChatView } from './components/ChatView';
import { Sidebar } from './components/Sidebar';

export function App() {
  // The browser picks the chat id; the server creates the chat on its first message.
  const [chatId, setChatId] = useState(() => crypto.randomUUID());

  return (
    <div className="flex h-dvh">
      <Sidebar onNewChat={() => setChatId(crypto.randomUUID())} />
      <ChatView key={chatId} chatId={chatId} />
    </div>
  );
}
