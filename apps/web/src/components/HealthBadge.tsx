import { useEffect, useState } from 'react';
import { fetchHealth } from '../lib/api';

type State = 'loading' | 'ok' | 'degraded' | 'down';

const styles: Record<State, { dot: string; label: string }> = {
  loading: { dot: 'bg-zinc-400', label: 'Vérification de l’API…' },
  ok: { dot: 'bg-emerald-500', label: 'API et base de données OK' },
  degraded: { dot: 'bg-amber-500', label: 'Base de données injoignable' },
  down: { dot: 'bg-red-500', label: 'API injoignable' },
};

export function HealthBadge() {
  const [state, setState] = useState<State>('loading');

  useEffect(() => {
    const controller = new AbortController();
    fetchHealth(controller.signal)
      .then((health) => setState(health.status === 'ok' ? 'ok' : 'degraded'))
      .catch(() => {
        if (!controller.signal.aborted) setState('down');
      });
    return () => controller.abort();
  }, []);

  const { dot, label } = styles[state];
  return (
    <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
      <span className={`size-2 rounded-full ${dot}`} />
      {label}
    </div>
  );
}
