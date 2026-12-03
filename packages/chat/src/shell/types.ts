import type { SettingTab } from '../host';

/** In-sidebar navigation. Does not put appMode=setting on the URL, so a refresh keeps the MCP runtime. */
export const OPEN_SETTINGS_EVENT = 'ddrl-open-settings';

const SETTING_TABS = new Set<SettingTab>([
  'ollamaSetting',
  'customModel',
  'mcp',
  'quickCommand',
  'customLink',
]);

/** 旧入口的 appMode：chat、setting，或者要在侧栏里打开的网址。 */
export function appModeFromLocation(search = window.location.search): string {
  return new URLSearchParams(search).get('appMode') || 'chat';
}

export function settingTabFromLocation(search = window.location.search): SettingTab | null {
  const tab = new URLSearchParams(search).get('tab');
  return tab && SETTING_TABS.has(tab as SettingTab) ? (tab as SettingTab) : null;
}
