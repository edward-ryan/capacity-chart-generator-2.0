import { useCallback, useRef, useState } from 'react';

/**
 * Keeps an undo / redo history. Rapid edits to the same field (typing)
 * are grouped into one step.
 */
export function useHistory<T>(initial: T | (() => T)) {
  const [state, setState] = useState<{ past: T[]; present: T; future: T[] }>(() => ({
    past: [], present: typeof initial === 'function' ? (initial as () => T)() : initial, future: [],
  }));
  const last = useRef<{ key: string; time: number }>({ key: '', time: 0 });

  const update = useCallback((patch: Partial<T>, groupKey?: string) => {
    setState(st => {
      const now = Date.now();
      const key = groupKey ?? Object.keys(patch).join(',');
      const group = key === last.current.key && now - last.current.time < 800;
      last.current = { key, time: now };
      const next = { ...st.present, ...patch };
      return {
        past: group ? st.past : [...st.past.slice(-99), st.present],
        present: next,
        future: [],
      };
    });
  }, []);

  const reset = useCallback((value: T) => {
    last.current = { key: '', time: 0 };
    setState(st => ({ past: [...st.past.slice(-99), st.present], present: value, future: [] }));
  }, []);

  const undo = useCallback(() => {
    last.current = { key: '', time: 0 };
    setState(st => st.past.length ? { past: st.past.slice(0, -1), present: st.past[st.past.length - 1], future: [st.present, ...st.future] } : st);
  }, []);

  const redo = useCallback(() => {
    last.current = { key: '', time: 0 };
    setState(st => st.future.length ? { past: [...st.past, st.present], present: st.future[0], future: st.future.slice(1) } : st);
  }, []);

  return { state: state.present, update, reset, undo, redo, canUndo: state.past.length > 0, canRedo: state.future.length > 0 };
}
