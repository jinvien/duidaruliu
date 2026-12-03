import { useTranslation } from 'react-i18next';

import { Group, NavRow } from './components/list';

import BarHeader from '../../shell/BarHeader';
import { useSplitSettings } from '../../shell/layout';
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

const SettingsPageView: React.FC = () => {
  const { t } = useTranslation();
  const { view, push, back } = useShellNav();
  const split = useSplitSettings();
  const page: SettingsPage = view.name === 'detail' ? view.page : 'general';
  const pageTitle = t(PAGES.find((item) => item.id === page)?.label ?? 'chat.settingsTitle');

  const list = (
    <div className="space-y-5 px-3 pt-(--page-inset) pb-6">
      {(['general', 'model', 'extension'] as const).map((group) => (
        <Group
          key={group}
          label={t(
            group === 'general'
              ? 'appearance.general'
              : group === 'model'
                ? 'appearance.models'
                : 'appearance.extensions'
          )}
        >
          {PAGES.filter((item) => item.group === group).map((item) => {
            const current = split && page === item.id;
            return (
              <NavRow
                key={item.id}
                title={t(item.label)}
                current={current}
                onClick={() => {
                  if (!current) push({ name: 'detail', page: item.id });
                }}
              />
            );
          })}
        </Group>
      ))}
    </div>
  );

  const detail = (
    <div className="relative min-h-0 flex-1 overflow-y-auto">
      <BarHeader title={pageTitle} onBack={back} />
      <div className="mx-auto max-w-[880px] px-4 pt-(--page-inset) pb-10">
        <PageBody page={page} />
      </div>
    </div>
  );

  if (split) {
    return (
      <div className="flex h-full bg-background">
        <aside className="relative w-64 shrink-0 overflow-y-auto border-r border-line">
          <BarHeader title={t('chat.settingsTitle')} />
          {list}
        </aside>
        {detail}
      </div>
    );
  }

  if (view.name === 'detail')
    return <div className="flex h-full flex-col bg-background">{detail}</div>;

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
