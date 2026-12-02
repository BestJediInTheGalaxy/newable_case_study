import { ChatScreen } from './components/ChatScreen';
import { Sidebar } from './components/Sidebar';

export function App() {
  return (
    <div className="flex h-dvh">
      <Sidebar />
      <ChatScreen />
    </div>
  );
}
