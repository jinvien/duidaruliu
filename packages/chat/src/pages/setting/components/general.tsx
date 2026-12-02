import { useEffect, useRef } from 'react';
import { Segmented, Select, notify } from '@ddrl/ui';
import { Download, Upload } from 'lucide-react';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';

import { useAppDispatch, useAppSelector } from '../../../hooks/useStore';
import {
  setChatBackground,
  setGlassPreference,
  setLanguage,
  setThemePreference,
  type ChatBackground,
  type GlassPreference,
  type ThemePreference,
} from '../../../store/appSlice';
import { initializeConversations } from '../../../store/historySlice';
import { exportJsonArrayToFile, uploadHistoryMessages } from '../../../utils/filesHelper';

const LANGS = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'en', label: 'English' },
  { value: 'ja', label: '日本語' },
  { value: 'ko', label: '한국어' },
  { value: 'es', label: 'Español' },
  { value: 'fr', label: 'Français' },
  { value: 'ru', label: 'Русский' },
];

function Group({ children }: { children: React.ReactNode }) {
  return <div className="overflow-hidden rounded-2xl bg-foreground/5">{children}</div>;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-foreground/6 px-3 py-2 last:border-0">
      <span className="text-[15px]">{label}</span>
      {children}
    </div>
  );
}

function ActionRow({
  icon,
  children,
  onClick,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="flex min-h-12 w-full items-center gap-2.5 border-b border-foreground/6 px-3 text-left text-[15px] text-[var(--accent-blue)] outline-none transition-colors duration-150 last:border-0 hover:bg-foreground/5 focus-visible:bg-foreground/5 active:bg-foreground/8"
      onClick={onClick}
    >
      {icon}
      {children}
    </button>
  );
}

const GeneralSetting: React.FC = () => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { theme, glass, background, lang } = useAppSelector((state) => state.app);
  const conversations = useAppSelector((state) => state.history.conversations);
  const fileRef = useRef<HTMLInputElement>(null);

  // 历史列表只在打开会话侧栏时才会加载，直接进设置页导出会拿到空数组。
  useEffect(() => {
    dispatch(initializeConversations());
  }, [dispatch]);

  return (
    <div className="space-y-5">
      <Group>
        <Row label={t('appearance.theme')}>
          <Segmented
            value={theme}
            onChange={(value) => dispatch(setThemePreference(value as ThemePreference))}
            options={[
              { value: 'system', label: t('appearance.system') },
              { value: 'light', label: t('appearance.light') },
              { value: 'dark', label: t('appearance.dark') },
            ]}
          />
        </Row>
        <Row label={t('appearance.glass')}>
          <Segmented
            value={glass}
            onChange={(value) => dispatch(setGlassPreference(value as GlassPreference))}
            options={[
              { value: 'clear', label: t('appearance.glassClear') },
              { value: 'regular', label: t('appearance.glassRegular') },
              { value: 'solid', label: t('appearance.glassSolid') },
            ]}
          />
        </Row>
        <Row label={t('appearance.background')}>
          <Segmented
            value={background}
            onChange={(value) => dispatch(setChatBackground(value as ChatBackground))}
            options={[
              { value: 'none', label: t('appearance.bgNone') },
              { value: 'sky', label: t('appearance.bgSky') },
              { value: 'aurora', label: t('appearance.bgAurora') },
              { value: 'dusk', label: t('appearance.bgDusk') },
            ]}
          />
        </Row>
      </Group>

      <Group>
        <Row label={t('appearance.language')}>
          <Select
            aria-label={t('appearance.language')}
            value={LANGS.some((item) => item.value === lang) ? lang : 'en'}
            onChange={(event) => dispatch(setLanguage(event.target.value))}
          >
            {LANGS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </Select>
        </Row>
      </Group>

      <Group>
        <input
          ref={fileRef}
          type="file"
          accept=".json"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            if (!file.name.endsWith('.json')) {
              notify.error(t('chat.fileExtFailed'));
              return;
            }
            uploadHistoryMessages({
              file,
              onSuccess: () => {
                notify.success(t('chat.uploadSuccess'));
                dispatch(initializeConversations());
              },
              onError: () => notify.error(t('chat.fileExtFailed')),
              onValidFailed: () => notify.error(t('chat.chatHistoryFailed')),
            });
          }}
        />
        <ActionRow icon={<Upload className="size-4" />} onClick={() => fileRef.current?.click()}>
          {t('chat.uploadConversation')}
        </ActionRow>
        <ActionRow
          icon={<Download className="size-4" />}
          onClick={() => {
            exportJsonArrayToFile(conversations, `ddrl_history_${dayjs().format('YYYY_MM_DD')}.json`);
            notify.success(t('chat.exportSuccess'));
          }}
        >
          {t('chat.exportConversation')}
        </ActionRow>
      </Group>
    </div>
  );
};

export default GeneralSetting;
