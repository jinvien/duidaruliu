import { useEffect, useState } from 'react';
import { Field, Input } from '@ddrl/ui';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { storageGet, storageSet } from '../../../host';
import { parseLinks, type LinkItem } from '../../../utils/links';
import { parseHttpUrl } from '../../../utils/url';
import { EditSheet, useSheetDraft } from './editSheet';
import { ActionRow, EmptyRow, Group, NavRow } from './list';

type LinkDraft = LinkItem & { index?: number };

const CustomLink: React.FC = () => {
  const { t } = useTranslation();
  const [links, setLinks] = useState<LinkItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState<LinkDraft | null>(null);

  useEffect(() => {
    void (async () => {
      const { customLinks } = await storageGet('sync', 'customLinks');
      setLinks(parseLinks(customLinks));
      setLoaded(true);
    })();
  }, []);

  const persist = (next: LinkItem[]) => {
    setLinks(next);
    void storageSet('sync', { customLinks: next });
  };

  return (
    <div className="space-y-5">
      <Group note={t('customLinkSetting.usedForQuickOpen')}>
        {loaded && links.length === 0 ? <EmptyRow>{t('customLinkSetting.empty')}</EmptyRow> : null}
        {links.map((link, index) => (
          <NavRow
            key={`${index}:${link.url}`}
            title={link.title}
            subtitle={link.url}
            onClick={() => setEditing({ ...link, index })}
          />
        ))}
        <ActionRow
          icon={<Plus className="size-4" />}
          onClick={() => setEditing({ title: '', url: '' })}
        >
          {t('customLinkSetting.addLink')}
        </ActionRow>
      </Group>
      <LinkSheet
        open={editing != null}
        draft={editing}
        onClose={() => setEditing(null)}
        onSave={(draft) => {
          const item = { title: draft.title.trim(), url: draft.url.trim() };
          persist(
            draft.index == null
              ? [...links, item]
              : links.map((link, index) => (index === draft.index ? item : link))
          );
          setEditing(null);
        }}
        onRemove={(draft) => {
          persist(links.filter((_, index) => index !== draft.index));
          setEditing(null);
        }}
      />
    </div>
  );
};

function LinkSheet({
  open,
  draft,
  onClose,
  onSave,
  onRemove,
}: {
  open: boolean;
  draft: LinkDraft | null;
  onClose: () => void;
  onSave: (draft: LinkDraft) => void;
  onRemove: (draft: LinkDraft) => void;
}) {
  const { t } = useTranslation();
  const { current, values, set, touched, setTouched } = useSheetDraft(open, draft, {
    title: '',
    url: '',
  });
  const titleError =
    touched && !values.title.trim() ? t('customLinkSetting.inputTitle') : undefined;
  const urlError = !touched
    ? undefined
    : !values.url.trim()
      ? t('customLinkSetting.inputWebSite')
      : parseHttpUrl(values.url)
        ? undefined
        : t('customLinkSetting.urlInvalid');
  const isEdit = current.index != null;
  return (
    <EditSheet
      open={open}
      title={t(isEdit ? 'customLinkSetting.editLink' : 'customLinkSetting.addLink')}
      onClose={onClose}
      onRemove={isEdit ? () => onRemove(current) : undefined}
      onSubmit={() => {
        setTouched(true);
        if (!values.title.trim() || !parseHttpUrl(values.url)) return;
        onSave({ ...current, ...values });
      }}
    >
      <Field label={t('customLinkSetting.titleLabel')} error={titleError}>
        <Input
          autoFocus={!isEdit}
          value={values.title}
          placeholder={t('customLinkSetting.inputTitlePlaceholder')}
          onChange={(event) => set('title', event.target.value)}
        />
      </Field>
      <Field label={t('customLinkSetting.linkAddress')} error={urlError}>
        <Input
          type="url"
          value={values.url}
          placeholder="https://"
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => set('url', event.target.value)}
        />
      </Field>
    </EditSheet>
  );
}

export default CustomLink;
