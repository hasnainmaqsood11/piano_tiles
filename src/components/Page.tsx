import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { useBack } from '../hooks/useBack';
import { goBack } from '../hooks/useRouter';
import { IconButton } from './buttons';

/** The frame every screen except the menu and the game sits in. */
export function Page({ title, children, wide = false }: { title: string; children: ReactNode; wide?: boolean }) {
  useBack(() => goBack());
  return (
    <div className="absolute inset-0 flex flex-col bg-(--scrim)" style={{ paddingTop: 'var(--top)', paddingLeft: 'var(--left)', paddingRight: 'var(--right)' }}>
      <header className={`mx-auto flex w-full items-center gap-3 px-4 py-3 ${wide ? 'max-w-3xl' : 'max-w-xl'}`}>
        <IconButton label="Back" onClick={() => goBack()} note={0}>
          <ChevronLeft size={24} />
        </IconButton>
        <h1 className="font-neon text-[1.75rem] leading-none">{title}</h1>
      </header>
      <main className="scroller min-h-0 flex-1">
        <div className={`mx-auto w-full px-4 pt-2 ${wide ? 'max-w-3xl' : 'max-w-xl'}`} style={{ paddingBottom: 'calc(var(--bottom) + 32px)' }}>
          {children}
        </div>
      </main>
    </div>
  );
}

export function Section({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`mb-6 ${className}`}>
      <h2 className="mb-2.5 text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}
