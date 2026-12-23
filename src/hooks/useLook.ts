import { useReducedMotion } from 'framer-motion';
import { useEffect, useMemo } from 'react';
import { levelFromXp, progressStore } from '../game/progress';
import type { RendererOptions } from '../game/renderer';
import { activeTheme, mix } from '../game/themes';
import { styleSystemBars } from '../utils/platform';
import { settingsStore } from '../utils/settings';
import { useStore } from '../utils/store';

/** The current theme and appearance, as the canvas renderer wants them. */
export function useLook(): RendererOptions {
  const settings = useStore(settingsStore);
  const level = levelFromXp(useStore(progressStore).xp);
  const reducedMotion = useReducedMotion() ?? false;
  const theme = activeTheme(settings.themeId, level);
  const light = settings.appearance === 'light';
  return useMemo(() => ({ theme, light, reducedMotion }), [theme, light, reducedMotion]);
}

/** Publishes the look to CSS. Call once, at the root. */
export function useApplyLook(look: RendererOptions): void {
  useEffect(() => {
    const { theme, light } = look;
    const root = document.documentElement;
    root.dataset.appearance = light ? 'light' : 'dark';
    const vars: Record<string, string> = {
      '--accent': theme.accent[0], '--accent-2': theme.accent[1], '--edge': theme.edge,
      '--tile-far': theme.tile[0], '--tile-near': theme.tile[1], '--sky-far': theme.sky[0], '--sky-near': theme.sky[2],
      '--accent-dark': mix(theme.sky[0], '#17143d', 0.45),
    };
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.sky[0]);
    styleSystemBars(light ? 'light' : 'dark');
  }, [look]);
}
