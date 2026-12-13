import { useSyncExternalStore } from 'react';

// A shared ticking clock, so screens can show elapsed time without calling Date.now() in render.
type Clock = { subscribe: (l: () => void) => () => void; snapshot: () => number };
const clocks = new Map<number, Clock>();

function clock(ms: number): Clock {
  let c = clocks.get(ms);
  if (c) return c;
  const listeners = new Set<() => void>();
  let timer: ReturnType<typeof setInterval> | null = null;
  c = {
    subscribe(l) {
      listeners.add(l);
      if (!timer) timer = setInterval(() => listeners.forEach((x) => x()), ms);
      return () => {
        listeners.delete(l);
        if (!listeners.size && timer) {
          clearInterval(timer);
          timer = null;
        }
      };
    },
    // Rounded to the tick, so repeated reads within one tick agree.
    snapshot: () => Math.floor(Date.now() / ms) * ms,
  };
  clocks.set(ms, c);
  return c;
}

/** The current time in ms, updated every `ms`. */
export function useNow(ms = 1000) {
  const c = clock(ms);
  return useSyncExternalStore(c.subscribe, c.snapshot);
}
