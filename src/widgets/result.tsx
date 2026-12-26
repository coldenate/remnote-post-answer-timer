import { renderWidget, useOnMessageBroadcast } from '@remnote/plugin-sdk';
import { useCallback, useEffect, useState } from 'react';
import { createBadge } from '../badge';
import type { Feedback } from '../session';

function Result() {
  const [elapsed, setElapsed] = useState<number | null>(null);
  const [badge] = useState(() => createBadge(setElapsed));
  useOnMessageBroadcast(useCallback(({ message }: { message: Feedback }) => {
    if (!document.hidden) badge.receive(message);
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
