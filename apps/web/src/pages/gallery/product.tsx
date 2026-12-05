import { useEffect, useRef, useState } from 'react';
import { AddIcon } from 'tdesign-icons-react';

import { Button, ConfirmDialog, Field, Input, Select, Textarea, useScrollCollapse } from '@ddrl/ui';
import i18n from '../../../../../packages/chat/src/i18n';
import WorkGroup from '../../../../../packages/chat/src/pages/chat/components/WorkGroup';
import ThumbRemoveButton from '../../../../../packages/chat/src/components/ThumbRemoveButton';
import BarHeader from '../../../../../packages/chat/src/shell/BarHeader';
import ChatBar from '../../../../../packages/chat/src/shell/ChatBar';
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
import { useAppearance } from './useAppearance';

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

const CHAT_TURNS: ({ role: 'user'; text: string } | { role: 'assistant'; paragraphs: string[] })[] =
  [
    {
      role: 'user',
      text: '对话区域滚动时，顶栏怎么配合阅读？',
    },
    {
      role: 'assistant',
      paragraphs: [
        '向下滚动进入阅读时，顶部的会话标题和整条顶边渐隐（ScrollEdge）一起收起，左右两端的玻璃胶囊按钮留在原处不动。',
        '收起之后，滚过的气泡与文字直接从左右两颗胶囊底下穿过，靠胶囊自身的磨砂、高光边与折射保持清晰。',
      ],
    },
    {
      role: 'user',
      text: '什么时候重新显示标题？',
    },
    {
      role: 'assistant',
      paragraphs: [
        '向上回滚一小段距离，或者回到对话最顶部时，顶边渐隐柔和铺开，标题随之落回原位。',
        '触顶与触底的橡皮筋回弹都会被忽略，不会在边界来回闪烁；底部的输入区也保持原样不动。',
      ],
    },
    {
      role: 'user',
      text: '为什么左右按钮不会跟着变淡？',
    },
    {
      role: 'assistant',
      paragraphs: [
        '外层顶栏容器不设透明度也不做位移，避免形成新的 Backdrop Root 把玻璃折射截断；只有标题和 ScrollEdge 内部的模糊层各自退场。',
        '退场在 150ms 后把隐藏层的 visibility 一并关掉，滚动期间不再额外占用模糊合成开销。',
      ],
    },
    {
      role: 'user',
      text: '切换极光背景或深色模式时表现一致吗？',
    },
    {
      role: 'assistant',
      paragraphs: [
        '一致。可以用画廊上方控制栏切换外观、材质、折射与背景，观察蓝色气泡和文字从左右两端胶囊下方穿过时的实时折光。',
      ],
    },
  ];

function Bar() {
  const { theme, setTheme } = useAppearance();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const collapsed = useScrollCollapse(scrollerRef);
  const [title, setTitle] = useState('通用');
  const lines = Array.from(
    { length: 8 },
    (_, index) => `第 ${index + 1} 行设置内容，向上滚动时顶栏留在原处。`
  );
  return (
    <Section id="bar">
      <Specimen plain label="对话页，向下滚动收起标题与顶边渐隐，左右两端按钮留在原处">
        <div className="relative h-80 overflow-hidden rounded-card border border-line">
          <ChatBar
            title="液态玻璃的设计细节"
            collapsed={collapsed}
            theme={theme}
            canExport
            onThemeChange={setTheme}
          />
          <div ref={scrollerRef} className="h-full overflow-y-auto px-4 pt-(--overlay-inset) pb-8">
            {CHAT_TURNS.map((turn, index) =>
              turn.role === 'user' ? (
                <div key={index} className="my-3 flex justify-end">
                  <div className="max-w-[85%] rounded-bubble bg-brand px-3 py-2 text-sm leading-relaxed text-white">
                    {turn.text}
                  </div>
                </div>
              ) : (
                <article key={index} className="my-4 space-y-2">
                  <div className="text-xs font-semibold text-muted-foreground">qwen3:8b</div>
                  {turn.paragraphs.map((paragraph, pIndex) => (
                    <p key={pIndex} className="text-sm leading-relaxed">
                      {paragraph}
                    </p>
                  ))}
                </article>
              )
            )}
          </div>
        </div>
      </Specimen>
      <Specimen plain label="二级页面，向上滚动时返回和标题留在原处">
        <div className="relative h-72 overflow-hidden rounded-card border border-line">
          <div className="h-full overflow-y-auto">
            <BarHeader
              title={title}
              onBack={title === '通用' ? () => setTitle('聊天') : undefined}
            />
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
      </Specimen>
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
