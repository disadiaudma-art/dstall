import { useEffect } from 'react';

// Tiny pub/sub so socket events can reach whichever page is mounted.
const handlers = new Map();

export const emitter = {
  on(evt, fn) {
    if (!handlers.has(evt)) handlers.set(evt, new Set());
    handlers.get(evt).add(fn);
    return () => handlers.get(evt)?.delete(fn);
  },
  emit(evt, payload) {
    handlers.get(evt)?.forEach((fn) => fn(payload));
  }
};

export function useBus(evt, fn) {
  useEffect(() => emitter.on(evt, fn), [evt, fn]);
}
