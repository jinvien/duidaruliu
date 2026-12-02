import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { getChatHost, storageGet } from '../../../host';
import { useShellNav } from '../../../shell/ChatRoot';

function asLinks(value: unknown): { title: string; url: string }[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is { title: string; url: string } =>
      !!item && typeof item === 'object' && typeof item.title === 'string' && typeof item.url === 'string',
  );
}

const Links: React.FC = () => {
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
    <section className="px-3 py-2 text-sm">
      <div className="mb-1 text-xs text-muted-foreground">{t('links.shortCut')}</div>
      <div className="flex flex-wrap gap-2">
        {links.map(({ title, url }) => (
          <button
            key={url + title}
            type="button"
            className="text-muted-foreground underline-offset-2 hover:underline"
            onClick={() => push({ name: 'iframe', url })}
          >
            {title}
          </button>
        ))}
      </div>
    </section>
  );
};

export default Links;
