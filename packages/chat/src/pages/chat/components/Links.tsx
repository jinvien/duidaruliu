import React, { useEffect, useState } from 'react';
import { Chip } from '@ddrl/ui';
import { useTranslation } from 'react-i18next';

import { getChatHost, storageGet } from '../../../host';
import { useShellNav } from '../../../shell/ChatRoot';

function asLinks(value: unknown): { title: string; url: string }[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is { title: string; url: string } =>
      !!item &&
      typeof item === 'object' &&
      typeof item.title === 'string' &&
      typeof item.url === 'string'
  );
}

const Links: React.FC<{ onNavigate?: () => void }> = ({ onNavigate }) => {
  const { t } = useTranslation();
  const { push } = useShellNav();
  const [links, setLinks] = useState<{ title: string; url: string }[]>([]);
  useEffect(() => {
    let cancel = false;
    void storageGet('sync', 'customLinks').then(({ customLinks }) => {
      if (!cancel) setLinks(asLinks(customLinks));
    });
    const unsubscribe = getChatHost().storage.subscribe((changes, area) => {
      if (area !== 'sync' || !changes.customLinks) return;
      setLinks(asLinks(changes.customLinks.newValue));
    });
    return () => {
      cancel = true;
      unsubscribe();
    };
  }, []);

  if (!links.length) return null;
  return (
    <section className="mx-2 border-t border-line px-0.5 pt-2.5 pb-3">
      <div className="px-2 pb-1.5 text-xs font-semibold text-muted-foreground">
        {t('links.shortCut')}
      </div>
      <div className="flex flex-wrap gap-1.5 px-1">
        {links.map(({ title, url }) => (
          <Chip
            key={url + title}
            className="h-8 max-w-full transition-[background-color,scale] active:scale-[0.96]"
            onClick={() => {
              onNavigate?.();
              push({ name: 'iframe', url });
            }}
          >
            {title}
          </Chip>
        ))}
      </div>
    </section>
  );
};

export default Links;
