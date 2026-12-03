import { createContext, useContext } from 'react';

export type Theme = 'system' | 'light' | 'dark';
export type Level = 'clear' | 'regular' | 'solid';
export type Material = 'regular' | 'clear';
export type Refraction = 'rest' | 'interactive' | 'always';
export type Bg = 'none' | 'sky' | 'aurora' | 'dusk';

export type Appearance = {
  theme: Theme;
  setTheme: (value: Theme) => void;
  level: Level;
  setLevel: (value: Level) => void;
  material: Material;
  setMaterial: (value: Material) => void;
  refraction: Refraction;
  setRefraction: (value: Refraction) => void;
  bg: Bg;
  setBg: (value: Bg) => void;
};

export const AppearanceContext = createContext<Appearance | null>(null);

export function useAppearance() {
  const value = useContext(AppearanceContext);
  if (!value) throw new Error('缺少外观设置');
  return value;
}
