import { useEffect, useState } from 'react';

export function useCountdown(target) {
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    if (!target) {
      setRemaining(0);
      return undefined;
    }
    const tick = () =>
      setRemaining(Math.max(0, Math.floor((new Date(target).getTime() - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [target]);

  return remaining;
}