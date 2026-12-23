import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { useBack } from '../hooks/useBack';
import { navigate } from '../hooks/useRouter';
import { IconButton } from './buttons';

interface Props {
  title: string;
  /** One line under the title saying what this page is for. */
  intro?: string;
  children: ReactNode;
  /** Where "back" goes. */
  parent?: string;
  /** A main tab: the tab bar is showing, so there is no back button. */
  tab?: boolean;
}

/** The frame every screen except the home screen and the game sits in. */
export function Page({ title, intro, children, parent = '/menu', tab = false }: Props) {
  // Up to the page this one belongs to, never back into a finished game.
  const back = () => navigate(parent, { replace: true });
  useBack(back);
  return (
    <div className="page">
      <header className="page-width flex items-center gap-3 pt-4 pb-3">
        {!tab && (
          <IconButton label="Back" onClick={back} note={0}>
            <ChevronLeft size={24} />
          </IconButton>
        )}
        <div className="min-w-0">
          <h1 className={`font-neon leading-tight ${tab ? 'text-[2.1rem]' : 'text-[1.7rem]'}`}>{title}</h1>
          {intro && <p className="text-soft">{intro}</p>}
        </div>
      </header>
      <main className="scroller min-h-0 flex-1">
        <div className="page-width pt-2 pb-8">{children}</div>
      </main>
    </div>
  );
}

export function Section({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`mb-7 ${className}`}>
      <h2 className="mb-2.5 text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}
