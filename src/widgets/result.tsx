import { renderWidget, useOnMessageBroadcast } from '@remnote/plugin-sdk';
import { useCallback, useEffect, useState } from 'react';
import { createBadge } from '../badge';

function Result() {
  const [elapsed, setElapsed] = useState<number | null>(null);
  const [badge] = useState(() => createBadge(setElapsed));
  useOnMessageBroadcast(useCallback((event?: { message?: unknown }) => {
    if (!document.hidden) badge.receive(event?.message);
  }, [badge]));

  useEffect(() => {
    document.addEventListener('visibilitychange', badge.clear);
    return () => {
      badge.cancel();
      document.removeEventListener('visibilitychange', badge.clear);
    };
  }, [badge]);

  return (
    <div className="recall" role="status" aria-atomic="true">
      {elapsed !== null && <span>Last card · <strong>{(elapsed / 1000).toFixed(1)} s</strong></span>}
    </div>
  );
}

renderWidget(Result);
