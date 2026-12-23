import { AnimatePresence, motion } from 'framer-motion';
import { useSyncExternalStore } from 'react';

let message: { id: number; text: string } | null = null;
let timer: number | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());

export function toast(text: string): void {
  message = { id: Date.now(), text };
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    message = null;
    emit();
  }, 2400);
  emit();
}

export function Toaster() {
  const current = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => message,
  );
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4" style={{ bottom: 'calc(var(--bottom) + 24px)' }}>
      <AnimatePresence>
        {current && (
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-full border border-white/20 bg-[#0b0a2a] px-5 py-3 font-semibold text-white shadow-xl"
          >
            {current.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
