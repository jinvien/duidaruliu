import { Button, GlassGroup, ScrollEdge } from '@ddrl/ui';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { useChatLayout, useMinWidth } from '../../shell/layout';
import { useShellNav } from '../../shell/ChatRoot';
import type { SettingsPage } from '../../shell/nav';
import GeneralSetting from './components/general';
import OllamaSetting from './components/ollama';
import CustomModelSetting from './components/customModel';
import McpSetting from './components/mcp';
import CustomLink from './components/customLink';
import QuickCommandSetting from './components/quickCommand';

const PAGES: { id: SettingsPage; group: 'general' | 'model' | 'extension'; label: string }[] = [
  { id: 'general', group: 'general', label: 'appearance.general' },
  { id: 'ollamaSetting', group: 'model', label: 'settingMenu.ollamaSetting' },
  { id: 'customModel', group: 'model', label: 'settingMenu.customModel' },
  { id: 'mcp', group: 'extension', label: 'settingMenu.mcp' },
  { id: 'quickCommand', group: 'extension', label: 'settingMenu.quickCommandSetting' },
  { id: 'customLink', group: 'extension', label: 'settingMenu.customLinkSetting' },
];

function PageBody({ page }: { page: SettingsPage }) {
  if (page === 'general') return <GeneralSetting />;
  if (page === 'ollamaSetting') return <OllamaSetting />;
  if (page === 'customModel') return <CustomModelSetting />;
  if (page === 'mcp') return <McpSetting />;
  if (page === 'quickCommand') return <QuickCommandSetting />;
  return <CustomLink />;
}

function BarHeader({ title, onBack }: { title: string; onBack?: () => void }) {
  const { t } = useTranslation();
  return (
    <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2.5 px-3">
      <ScrollEdge edge="top" className="z-0 h-[72px]" />
      {onBack ? (
        <GlassGroup className="relative">
          <Button variant="glass" size="icon" aria-label={t('chat.backToChat')} onClick={onBack}>
            <ChevronLeft className="size-5" />
          </Button>
        </GlassGroup>
      ) : null}
      <h1 className="relative min-w-0 truncate text-[17px] font-semibold">{title}</h1>
    </header>
  );
}

const SettingsPageView: React.FC = () => {
  const { t } = useTranslation();
  const { view, push, back } = useShellNav();
  const layout = useChatLayout();
  const wide = useMinWidth(800);
  const split = layout === 'desktop' && wide;
  const page: SettingsPage = view.name === 'detail' ? view.page : 'general';
  const pageTitle = t(PAGES.find((item) => item.id === page)?.label ?? 'chat.settingsTitle');

  const list = (
    <div className="space-y-5 px-3 pt-1 pb-6">
      {(['general', 'model', 'extension'] as const).map((group) => (
        <section key={group}>
          <div className="px-3 pb-1.5 text-xs font-medium text-muted-foreground">
            {t(group === 'general' ? 'appearance.general' : group === 'model' ? 'appearance.models' : 'appearance.extensions')}
          </div>
          <div className="overflow-hidden rounded-2xl bg-foreground/5">
            {PAGES.filter((item) => item.group === group).map((item) => {
              const current = split && page === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={current ? 'page' : undefined}
                  className={`flex h-12 w-full items-center justify-between border-b border-foreground/6 px-3 text-left text-[15px] outline-none transition-colors duration-150 last:border-0 hover:bg-foreground/5 focus-visible:bg-foreground/5 active:bg-foreground/8 ${
                    current ? 'bg-foreground/8' : ''
                  }`}
                  onClick={() => {
                    if (!current) push({ name: 'detail', page: item.id });
                  }}
                >
                  <span>{t(item.label)}</span>
                  <ChevronRight className="size-4 text-muted-foreground" />
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );

  const detail = (
    <div className="relative min-h-0 flex-1 overflow-y-auto">
      <BarHeader title={pageTitle} onBack={back} />
      <div className="mx-auto max-w-[880px] px-4 pt-1 pb-10">
        <PageBody page={page} />
      </div>
    </div>
  );

  if (split) {
    return (
      <div className="flex h-full bg-background">
        <aside className="relative w-64 shrink-0 overflow-y-auto border-r border-foreground/8">
          <BarHeader title={t('chat.settingsTitle')} />
          {list}
        </aside>
        {detail}
      </div>
    );
  }

  if (view.name === 'detail') return <div className="flex h-full flex-col bg-background">{detail}</div>;

  return (
    <div className="flex h-full flex-col bg-background">
      <div className="relative min-h-0 flex-1 overflow-y-auto">
        <BarHeader title={t('chat.settingsTitle')} onBack={back} />
        {list}
      </div>
    </div>
  );
};

export default SettingsPageView;
