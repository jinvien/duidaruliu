import { useEffect, useRef } from 'react';
import { Segmented, Select, notify } from '@ddrl/ui';
import { Download, Upload } from 'lucide-react';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';

import { useAppDispatch, useAppSelector } from '../../../hooks/useStore';
import {
  setChatBackground,
  setGlassMaterial,
  setGlassPreference,
  setGlassRefraction,
  setLanguage,
  setThemePreference,
  type ChatBackground,
  type GlassMaterialPreference,
  type GlassPreference,
  type GlassRefractionPreference,
  type ThemePreference,
} from '../../../store/appSlice';
import { initializeConversations } from '../../../store/historySlice';
import { exportJsonArrayToFile, uploadHistoryMessages } from '../../../utils/filesHelper';
import { ActionRow, Group, Row } from './list';

const LANGS = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'en', label: 'English' },
  { value: 'ja', label: '日本語' },
  { value: 'ko', label: '한국어' },
  { value: 'es', label: 'Español' },
  { value: 'fr', label: 'Français' },
  { value: 'ru', label: 'Русский' },
];

const GeneralSetting: React.FC = () => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const { theme, glass, glassMaterial, glassRefraction, background, lang } = useAppSelector((state) => state.app);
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

      <Group
        label={t('appearance.liquidGlass')}
        note={
          <>
            {t('appearance.glassLevelNote')}
            <br />
            {t('appearance.glassMaterialNote')}
            <br />
            {t('appearance.glassRefractionNote')}
          </>
        }
      >
        <Row label={t('appearance.glassLevel')}>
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
        <Row label={t('appearance.glassMaterial')}>
          <Segmented
            value={glassMaterial}
            onChange={(value) => dispatch(setGlassMaterial(value as GlassMaterialPreference))}
            options={[
              { value: 'regular', label: t('appearance.materialRegular') },
              { value: 'clear', label: t('appearance.materialClear') },
            ]}
          />
        </Row>
        <Row label={t('appearance.glassRefraction')}>
          <Segmented
            value={glassRefraction}
            onChange={(value) => dispatch(setGlassRefraction(value as GlassRefractionPreference))}
            options={[
              { value: 'rest', label: t('appearance.refractionRest') },
              { value: 'interactive', label: t('appearance.refractionInteractive') },
              { value: 'always', label: t('appearance.refractionAlways') },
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
