import type { SettingTab } from '../host';
import { appModeFromLocation, settingTabFromLocation } from './types';

export type SettingsPage = 'general' | SettingTab;

export type ShellView =
  | { name: 'chat' }
  | { name: 'settings' }
  | { name: 'detail'; page: SettingsPage }
  | { name: 'iframe'; url: string };

export function shellViewFromLocation(search = window.location.search): ShellView {
  const mode = appModeFromLocation(search);
  if (/^https?:\/\//.test(mode)) return { name: 'iframe', url: mode };
  if (mode === 'setting') {
    const tab = settingTabFromLocation(search);
    return tab ? { name: 'detail', page: tab } : { name: 'settings' };
  }
  return { name: 'chat' };
}

export function isShellView(value: unknown): value is ShellView {
  if (!value || typeof value !== 'object') return false;
  const name = (value as { name?: unknown }).name;
  if (name === 'chat' || name === 'settings') return true;
  if (name === 'iframe') return typeof (value as { url?: unknown }).url === 'string';
  if (name === 'detail') {
    const page = (value as { page?: unknown }).page;
    return (
      page === 'general' ||
      page === 'ollamaSetting' ||
      page === 'customModel' ||
      page === 'mcp' ||
      page === 'quickCommand' ||
      page === 'customLink'
    );
  }
  return false;
}
