import { useEffect, useState } from 'react';
import { Button, Field, Input, Sheet } from '@ddrl/ui';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { storageGet, storageSet } from '../../../host';
import { ActionRow, EmptyRow, Group, NavRow } from './list';

type LinkItem = { title: string; url: string };
type LinkDraft = LinkItem & { index?: number };

const URL_PATTERN = /^https?:\/\/.+/i;

const CustomLink: React.FC = () => {
  const { t } = useTranslation();
  const [links, setLinks] = useState<LinkItem[]>([]);
  const [editing, setEditing] = useState<LinkDraft | null>(null);

  useEffect(() => {
    void (async () => {
      const { customLinks } = await storageGet('sync', 'customLinks');
      setLinks(Array.isArray(customLinks) ? customLinks : []);
    })();
  }, []);

  const persist = (next: LinkItem[]) => {
    setLinks(next);
    void storageSet('sync', { customLinks: next });
  };

  return (
    <div className="space-y-5">
      <Group note={t('customLinkSetting.usedForQuickOpen')}>
        {links.length === 0 ? <EmptyRow>{t('customLinkSetting.empty')}</EmptyRow> : null}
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
      {editing ? (
        <LinkSheet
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
      ) : null}
    </div>
  );
};

function LinkSheet({
  draft,
  onClose,
  onSave,
  onRemove,
}: {
  draft: LinkDraft;
  onClose: () => void;
  onSave: (draft: LinkDraft) => void;
  onRemove: (draft: LinkDraft) => void;
}) {
  const { t } = useTranslation();
  const [title, setTitle] = useState(draft.title);
  const [url, setUrl] = useState(draft.url);
  const [touched, setTouched] = useState(false);
  const titleError = touched && !title.trim() ? t('customLinkSetting.inputTitle') : undefined;
  const urlError = !touched
    ? undefined
    : !url.trim()
      ? t('customLinkSetting.inputWebSite')
      : URL_PATTERN.test(url.trim())
        ? undefined
        : t('customLinkSetting.inputWebSitePlaceholder');
  const submit = () => {
    setTouched(true);
    if (!title.trim() || !URL_PATTERN.test(url.trim())) return;
    onSave({ ...draft, title, url });
  };
  const isEdit = draft.index != null;
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t(isEdit ? 'customLinkSetting.editLink' : 'customLinkSetting.addLink')}
      closeLabel={t('formAction.close')}
      footer={
        <>
          {isEdit ? (
            <Button
              variant="ghost"
              className="mr-auto text-destructive"
              onClick={() => onRemove(draft)}
            >
              {t('formAction.delete')}
            </Button>
          ) : null}
          <Button variant="prominent" onClick={submit}>
            {t('formAction.save')}
          </Button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Field label={t('customLinkSetting.titleLabel')} error={titleError}>
          <Input
            autoFocus={!isEdit}
            value={title}
            placeholder={t('customLinkSetting.inputTitlePlaceholder')}
            onChange={(event) => setTitle(event.target.value)}
          />
        </Field>
        <Field label={t('customLinkSetting.linkAddress')} error={urlError}>
          <Input
            type="url"
            value={url}
            placeholder="https://"
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => setUrl(event.target.value)}
          />
        </Field>
      </form>
    </Sheet>
  );
}

export default CustomLink;
