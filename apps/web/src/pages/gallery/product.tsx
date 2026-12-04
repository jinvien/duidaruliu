import { useEffect, useState } from 'react';
import { AddIcon } from 'tdesign-icons-react';

import { Button, ConfirmDialog, Field, Input, Select, Textarea } from '@ddrl/ui';
import i18n from '../../../../../packages/chat/src/i18n';
import WorkGroup from '../../../../../packages/chat/src/pages/chat/components/WorkGroup';
import ThumbRemoveButton from '../../../../../packages/chat/src/components/ThumbRemoveButton';
import BarHeader from '../../../../../packages/chat/src/shell/BarHeader';
import {
  EditSheet,
  useSheetDraft,
} from '../../../../../packages/chat/src/pages/setting/components/editSheet';
import {
  ActionRow,
  EmptyRow,
  Group,
  NavRow,
  PageIntro,
  Row,
} from '../../../../../packages/chat/src/pages/setting/components/list';

import type { WorkStep } from '../../../../../packages/chat/src/utils/chatView';

import { Approval } from './approval';
import { Section, Specimen } from './stage';

/** 订阅聊天文案。网页包不直接依赖 react-i18next，语言切换仍要让这里重绘。 */
function useT() {
  const [language, setLanguage] = useState(i18n.language);
  useEffect(() => {
    const onChange = (next: string) => setLanguage(next);
    i18n.on('languageChanged', onChange);
    return () => i18n.off('languageChanged', onChange);
  }, []);
  return (key: string, options?: { name?: string }) => i18n.t(key, { ...options, lng: language });
}

const LANGS = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'en', label: 'English' },
  { value: 'ja', label: '日本語' },
  { value: 'ko', label: '한국어' },
  { value: 'es', label: 'Español' },
  { value: 'fr', label: 'Français' },
  { value: 'ru', label: 'Русский' },
];

const DONE: WorkStep[] = [
  { type: 'thinking', text: '先确认这是组件预览，玻璃只是其中一层。' },
  {
    type: 'search',
    searches: [
      {
        id: 'search-1',
        status: 'done',
        query: 'liquid glass',
        results: [
          {
            title: 'Human Interface Guidelines',
            url: 'https://developer.apple.com/design/',
            siteName: 'Apple',
          },
        ],
      },
    ],
  },
  {
    type: 'tool',
    name: '读取文件',
    content: 'GlassSurface.tsx\nGlassGroup.tsx\nScrollEdge.tsx',
  },
  { type: 'tool', name: '连接服务', content: '无法连接', isError: true },
];

const LIVE: WorkStep[] = [
  { type: 'thinking', text: '正在把按钮、弹层和设置列表放到同一页，方便对照实际界面。' },
];

const EMPTY_DRAFT = { name: '', note: '' };

export function Product() {
  return (
    <>
      <SettingsList />
      <Bar />
      <Work />
      <Approval />
      <Thumbs />
      <Editor />
    </>
  );
}

function SettingsList() {
  const t = useT();
  const [items, setItems] = useState(['翻译', '总结', '润色']);
  const [current, setCurrent] = useState('翻译');
  const [ask, setAsk] = useState(false);
  const language = LANGS.some((item) => item.value === i18n.language) ? i18n.language : 'en';

  return (
    <Section id="settings">
      <div className="space-y-5">
        <PageIntro>{t('quickCommandSetting.description')}</PageIntro>
        <Group>
          <Row label={t('appearance.language')}>
            <Select
              aria-label={t('appearance.language')}
              value={language}
              onChange={(event) => void i18n.changeLanguage(event.target.value)}
            >
              {LANGS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Row>
        </Group>
        <Group label={t('quickCommandSetting.title')}>
          {items.length === 0 ? (
            <EmptyRow>{t('quickCommandSetting.emptyCategory')}</EmptyRow>
          ) : (
            items.map((item) => (
              <NavRow
                key={item}
                title={item}
                subtitle={item === '翻译' ? '把选中内容译成中文' : undefined}
                current={current === item}
                onClick={() => setCurrent(item)}
              />
            ))
          )}
          <ActionRow
            icon={<AddIcon className="size-4" />}
            onClick={() => setItems((list) => [...list, `未命名 ${list.length + 1}`])}
          >
            {t('quickCommandSetting.addCommand')}
          </ActionRow>
          <ActionRow tone="destructive" disabled={items.length === 0} onClick={() => setAsk(true)}>
            {t('formAction.delete')}
          </ActionRow>
        </Group>
      </div>
      <ConfirmDialog
        open={ask}
        destructive
        title={t('quickCommandSetting.deleteCategoryConfirm', { name: '快捷指令' })}
        confirmLabel={t('formAction.delete')}
        cancelLabel={t('formAction.cancel')}
        onOpenChange={setAsk}
        onConfirm={() => setItems([])}
      />
    </Section>
  );
}

function Bar() {
  const [title, setTitle] = useState('通用');
  const lines = Array.from(
    { length: 8 },
    (_, index) => `第 ${index + 1} 行设置内容，向上滚动时顶栏留在原处。`
  );
  return (
    <Section id="bar">
      <div className="relative h-72 overflow-hidden rounded-card border border-line">
        <div className="h-full overflow-y-auto">
          <BarHeader title={title} onBack={title === '通用' ? () => setTitle('聊天') : undefined} />
          <div className="space-y-3 px-4 pb-8">
            {lines.map((line) => (
              <p key={line} className="text-body">
                {line}
              </p>
            ))}
          </div>
        </div>
      </div>
      {title === '聊天' ? (
        <Button size="sm" variant="secondary" onClick={() => setTitle('通用')}>
          进入通用
        </Button>
      ) : null}
    </Section>
  );
}

function Work() {
  return (
    <Section id="work">
      <Specimen plain label="已结束，自动收起">
        <WorkGroup steps={DONE} live={false} />
      </Specimen>
      <Specimen plain label="进行中，展开时标题固定">
        <WorkGroup steps={LIVE} live />
      </Specimen>
    </Section>
  );
}

function Thumbs() {
  const [items, setItems] = useState(['甲', '乙', '丙']);
  return (
    <Section id="thumb">
      <Specimen>
        <div className="flex flex-wrap items-center gap-3">
          {items.map((item) => (
            <div key={item} className="relative size-14 rounded-control bg-fill">
              <span className="flex size-full items-center justify-center text-body">{item}</span>
              <ThumbRemoveButton
                onClick={() => setItems((list) => list.filter((entry) => entry !== item))}
              />
            </div>
          ))}
          {items.length === 0 ? (
            <Button size="sm" variant="secondary" onClick={() => setItems(['甲', '乙', '丙'])}>
              恢复
            </Button>
          ) : null}
        </div>
      </Specimen>
    </Section>
  );
}

function Editor() {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<typeof EMPTY_DRAFT | null>(null);
  const [saved, setSaved] = useState<typeof EMPTY_DRAFT | null>(null);
  const sheet = useSheetDraft(open, draft, EMPTY_DRAFT);
  const creating = !draft?.name;

  const openNew = () => {
    setDraft({ ...EMPTY_DRAFT });
    setOpen(true);
  };
  const openEdit = () => {
    setDraft(saved?.name ? { ...saved } : { name: '翻译', note: '把选中内容译成中文' });
    setOpen(true);
  };
  const submit = () => {
    sheet.setTouched(true);
    if (!sheet.values.name.trim()) return;
    setSaved({ ...sheet.values });
    setOpen(false);
  };

  return (
    <Section id="edit">
      <Specimen>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={openNew}>
            新建
          </Button>
          <Button variant="secondary" onClick={openEdit}>
            编辑
          </Button>
        </div>
        {saved ? <p className="text-label text-muted-foreground">已保存「{saved.name}」</p> : null}
      </Specimen>
      <EditSheet
        open={open}
        title={
          creating ? t('quickCommandSetting.addCommand') : t('quickCommandSetting.editCommand')
        }
        onClose={() => setOpen(false)}
        onSubmit={submit}
        onRemove={
          creating
            ? undefined
            : () => {
                setSaved(null);
                setOpen(false);
              }
        }
      >
        <Field
          label={t('quickCommandSetting.titleLabel')}
          error={
            sheet.touched && !sheet.values.name.trim()
              ? t('quickCommandSetting.commandTitleRequired')
              : undefined
          }
        >
          <Input
            value={sheet.values.name}
            onChange={(event) => sheet.set('name', event.target.value)}
          />
        </Field>
        <Field label={t('quickCommandSetting.contentLabel')}>
          <Textarea
            value={sheet.values.note}
            onChange={(event) => sheet.set('note', event.target.value)}
          />
        </Field>
      </EditSheet>
    </Section>
  );
}
