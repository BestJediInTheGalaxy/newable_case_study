import { ChatInput } from './components/ChatInput';
import { Sidebar } from './components/Sidebar';

export function App() {
  return (
    <div className="flex h-dvh">
      <Sidebar />
      <main className="flex flex-1 flex-col items-center justify-center px-4">
        <div className="w-full max-w-2xl space-y-6">
          <h1 className="text-center text-2xl font-semibold">Quelle météo voulez-vous explorer&nbsp;?</h1>
          <ChatInput onSubmit={() => {}} disabled placeholder="Le chat n’est pas encore connecté" />
        </div>
      </main>
    </div>
  );
}
