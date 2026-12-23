import { motion } from 'framer-motion';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useBack } from '../hooks/useBack';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** A modal that traps focus, closes on back or Escape, and gives focus back afterwards. */
export function Dialog({ title, onClose, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useBack(onClose);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const node = box.current!;
    const items = () => [...node.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), a[href]')];
    (node.querySelector<HTMLElement>('[data-autofocus]') ?? items()[0])?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const all = items();
      const first = all[0];
      const last = all[all.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    node.addEventListener('keydown', onKey);
    return () => {
      node.removeEventListener('keydown', onKey);
      before?.focus?.();
    };
  }, []);

  return (
    <motion.div
      className="fixed inset-0 z-40 grid place-items-center bg-[#0b0a2a]/60 p-5 backdrop-blur-md"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="scroller max-h-full w-full max-w-sm rounded-3xl border border-line bg-(--panel-solid) p-6 text-ink shadow-2xl"
        initial={{ scale: 0.94, y: 12 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 420, damping: 30 }}
      >
        <h2 id={titleId} className="font-neon text-2xl">{title}</h2>
        {children}
      </motion.div>
    </motion.div>
  );
}
