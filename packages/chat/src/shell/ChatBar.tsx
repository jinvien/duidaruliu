import { Button, GlassGroup, Menu, MenuItem, MenuSeparator, ScrollEdge } from '@ddrl/ui';
import { Ellipsis, Menu as MenuIcon, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { THEME_PREFERENCES, type ThemePreference } from '../store/appSlice';

/** 对话页的悬浮顶栏：向下滚动时收起标题与顶边渐隐，左右两端的玻璃胶囊按钮留在原处。 */
export default function ChatBar({
  title,
  collapsed = false,
  theme,
  canExport = false,
  onToggleHistory,
  onNewChat,
  onOpenSettings,
  onExport,
  onThemeChange,
}: {
  title?: string;
  collapsed?: boolean;
  theme: ThemePreference;
  canExport?: boolean;
  onToggleHistory?: () => void;
  onNewChat?: () => void;
  onOpenSettings?: () => void;
  onExport?: () => void;
  onThemeChange?: (next: ThemePreference) => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <ScrollEdge edge="top" hidden={collapsed} />
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20">
        <div className="mx-auto flex h-(--bar-h) max-w-[760px] items-center gap-2 px-3">
          <div className="pointer-events-auto">
            <GlassGroup>
              <Button
                variant="glass"
                size="icon"
                aria-label={t('chat.openSideMenu')}
                onClick={onToggleHistory}
              >
                <MenuIcon className="size-5" />
              </Button>
            </GlassGroup>
          </div>
          {title ? (
            <div
              aria-hidden={collapsed || undefined}
              data-hidden={collapsed ? '' : undefined}
              className="bar-title pointer-events-none min-w-0 flex-1 truncate text-left text-title font-semibold"
            >
              {title}
            </div>
          ) : (
            <div className="flex-1" />
          )}
          <div className="pointer-events-auto">
            <GlassGroup>
              <Button
                variant="glass"
                size="icon"
                aria-label={t('chat.newChat')}
                onClick={onNewChat}
              >
                <Plus className="size-5" />
              </Button>
              <Menu
                align="end"
                trigger={
                  <Button variant="glass" size="icon" aria-label={t('chat.more')}>
                    <Ellipsis className="size-5" />
                  </Button>
                }
              >
                <MenuItem onClick={onOpenSettings}>{t('chat.settingsTitle')}</MenuItem>
                <MenuItem disabled={!canExport} onClick={onExport}>
                  {t('chat.exportThis')}
                </MenuItem>
                <MenuSeparator />
                {THEME_PREFERENCES.map((item) => (
                  <MenuItem
                    key={item}
                    checked={theme === item}
                    closeOnClick={false}
                    onClick={() => onThemeChange?.(item)}
                  >
                    {t(`appearance.${item}`)}
                  </MenuItem>
                ))}
              </Menu>
            </GlassGroup>
          </div>
        </div>
      </header>
    </>
  );
}
