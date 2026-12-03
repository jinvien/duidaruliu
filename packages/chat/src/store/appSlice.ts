import { storageGet, storageSet } from '../host';
import { createSlice, PayloadAction, createAsyncThunk } from '@reduxjs/toolkit';
import i18n from '../i18n';

export type ThemePreference = 'system' | 'light' | 'dark';
/** 主题选项只此一份：Header 的菜单和设置页的 Segmented 都引用它。 */
export const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark'];
export type GlassPreference = 'clear' | 'regular' | 'solid';
export type ChatBackground = 'none' | 'sky' | 'aurora' | 'dusk';
export type GlassMaterialPreference = 'regular' | 'clear';
/** interactive 是各组件自己的默认：控件按下时折射，弹出层打开期间折射。 */
export type GlassRefractionPreference = 'rest' | 'interactive' | 'always';

export type AppState = {
  /** Resolved appearance. Preference lives in `theme`. */
  isDarkMode: boolean;
  theme: ThemePreference;
  lang: string;
  glass: GlassPreference;
  glassMaterial: GlassMaterialPreference;
  glassRefraction: GlassRefractionPreference;
  background: ChatBackground;
};

function systemPrefersDark() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  );
}

export function normalizeAppSettings(raw: Partial<AppState> | null | undefined): AppState {
  const lang =
    typeof raw?.lang === 'string' && raw.lang
      ? raw.lang
      : typeof navigator !== 'undefined'
        ? navigator.language
        : 'en';
  const theme: ThemePreference =
    raw?.theme === 'system' || raw?.theme === 'light' || raw?.theme === 'dark'
      ? raw.theme
      : typeof raw?.isDarkMode === 'boolean'
        ? raw.isDarkMode
          ? 'dark'
          : 'light'
        : 'system';
  const glass: GlassPreference =
    raw?.glass === 'clear' || raw?.glass === 'solid' ? raw.glass : 'regular';
  const glassMaterial: GlassMaterialPreference =
    raw?.glassMaterial === 'clear' ? 'clear' : 'regular';
  const glassRefraction: GlassRefractionPreference =
    raw?.glassRefraction === 'rest' || raw?.glassRefraction === 'always'
      ? raw.glassRefraction
      : 'interactive';
  const background: ChatBackground =
    raw?.background === 'sky' || raw?.background === 'aurora' || raw?.background === 'dusk'
      ? raw.background
      : 'none';
  const isDarkMode = theme === 'dark' || (theme === 'system' && systemPrefersDark());
  return { isDarkMode, theme, lang, glass, glassMaterial, glassRefraction, background };
}

const initialState: AppState = normalizeAppSettings(undefined);

function persist(state: AppState) {
  void storageSet('sync', { appSettings: { ...state } });
}

export const initializeApp = createAsyncThunk('app/initialize', async () => {
  const { appSettings } = await storageGet('sync', 'appSettings');
  return normalizeAppSettings(appSettings);
});

const appSlice = createSlice({
  name: 'app',
  initialState,
  reducers: {
    setThemePreference(state, action: PayloadAction<ThemePreference>) {
      const next = normalizeAppSettings({ ...state, theme: action.payload });
      Object.assign(state, next);
      persist(state);
    },
    syncSystemTheme(state, action: PayloadAction<boolean>) {
      if (state.theme !== 'system') return;
      state.isDarkMode = action.payload;
    },
    setGlassPreference(state, action: PayloadAction<GlassPreference>) {
      state.glass = action.payload;
      persist(state);
    },
    setGlassMaterial(state, action: PayloadAction<GlassMaterialPreference>) {
      state.glassMaterial = action.payload;
      persist(state);
    },
    setGlassRefraction(state, action: PayloadAction<GlassRefractionPreference>) {
      state.glassRefraction = action.payload;
      persist(state);
    },
    setChatBackground(state, action: PayloadAction<ChatBackground>) {
      state.background = action.payload;
      persist(state);
    },
    setLanguage(state, action: PayloadAction<string>) {
      state.lang = action.payload;
      void i18n.changeLanguage(action.payload);
      persist(state);
    },
    updateAppSettings(state, action: PayloadAction<Partial<AppState>>) {
      const next = normalizeAppSettings({ ...state, ...action.payload });
      if (state.lang !== next.lang) void i18n.changeLanguage(next.lang);
      Object.assign(state, next);
    },
  },
  extraReducers: (builder) => {
    builder.addCase(initializeApp.fulfilled, (state, action) => {
      if (state.lang !== action.payload.lang) void i18n.changeLanguage(action.payload.lang);
      Object.assign(state, action.payload);
    });
  },
});

export const {
  setThemePreference,
  syncSystemTheme,
  setGlassPreference,
  setGlassMaterial,
  setGlassRefraction,
  setChatBackground,
  setLanguage,
  updateAppSettings,
} = appSlice.actions;

export default appSlice;
