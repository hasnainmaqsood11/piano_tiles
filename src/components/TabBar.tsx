import { ChartNoAxesColumn, House, Layers, Music2, Settings, type LucideIcon } from 'lucide-react';
import { audio } from '../audio/audio';
import { navigate } from '../hooks/useRouter';

export const TABS: Array<{ path: string; label: string; icon: LucideIcon }> = [
  { path: '/menu', label: 'Home', icon: House },
  { path: '/modes', label: 'Modes', icon: Layers },
  { path: '/songs', label: 'Songs', icon: Music2 },
  { path: '/progress', label: 'Progress', icon: ChartNoAxesColumn },
  { path: '/settings', label: 'Settings', icon: Settings },
];

/** Tabs replace each other in the browser history, so its back button leads home rather than through every tab. */
export function openTab(path: string, from: string): void {
  navigate(path, { replace: from !== '/menu' });
}

export function TabBar({ path }: { path: string }) {
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map(({ path: to, label, icon: Icon }, i) => (
        <button
          key={to}
          type="button"
          aria-current={to === path ? 'page' : undefined}
          onClick={() => {
            audio.unlock();
            audio.button(i);
            openTab(to, path);
          }}
        >
          <span className="tabbar-key"><Icon size={22} strokeWidth={2.1} /></span>
          {label}
        </button>
      ))}
    </nav>
  );
}
