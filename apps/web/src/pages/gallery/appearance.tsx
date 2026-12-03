import { useEffect, useMemo, useState, type ReactNode } from 'react';

import {
  AppearanceContext,
  type Bg,
  type Level,
  type Material,
  type Refraction,
  type Theme,
} from './useAppearance';

const INITIAL = {
  theme: 'system' as const,
  level: 'regular' as const,
  material: 'regular' as const,
  refraction: 'interactive' as const,
  bg: 'aurora' as const,
};

/** 和聊天壳一样，把外观写到 html 上，玻璃和深色才在整页生效。 */
export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(INITIAL.theme);
  const [level, setLevel] = useState<Level>(INITIAL.level);
  const [material, setMaterial] = useState<Material>(INITIAL.material);
  const [refraction, setRefraction] = useState<Refraction>(INITIAL.refraction);
  const [bg, setBg] = useState<Bg>(INITIAL.bg);

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && media.matches);
      root.classList.toggle('dark', dark);
      root.style.colorScheme = dark ? 'dark' : 'light';
      root.dataset.glass = level;
      root.dataset.glassMaterial = material;
      root.dataset.glassRefraction = refraction;
      root.dataset.bg = bg;
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme, level, material, refraction, bg]);

  useEffect(() => {
    const root = document.documentElement;
    return () => {
      root.classList.remove('dark');
      root.style.colorScheme = '';
      delete root.dataset.glass;
      delete root.dataset.glassMaterial;
      delete root.dataset.glassRefraction;
      delete root.dataset.bg;
    };
  }, []);

  const value = useMemo(
    () => ({
      theme,
      setTheme,
      level,
      setLevel,
      material,
      setMaterial,
      refraction,
      setRefraction,
      bg,
      setBg,
    }),
    [theme, level, material, refraction, bg]
  );

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}
