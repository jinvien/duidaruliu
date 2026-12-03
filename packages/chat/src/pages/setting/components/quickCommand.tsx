import { useEffect, useRef, useState } from 'react';
import {
  Button,
  ConfirmDialog,
  Field,
  Input,
  Menu,
  MenuItem,
  Sheet,
  Textarea,
  notify,
} from '@ddrl/ui';
import { Ellipsis, FolderPlus, Plus, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { storageGet, storageSet } from '../../../host';
import {
  ARTICLE_CATEGORY_ID,
  buildDefaultQuickCommands,
  newId,
  normalizeQuickCommands,
  type QuickCommandCategory,
} from '../../../utils/quickCommand';
import { ActionRow, EmptyRow, Group, NavRow } from './list';

type CommandDraft = { categoryId: string; id?: string; title: string; content: string };
type CategoryDraft = { id?: string; name: string };

const QuickCommandSetting: React.FC = () => {
  const { t } = useTranslation();
  const [categories, setCategories] = useState<QuickCommandCategory[]>([]);
  const [command, setCommand] = useState<CommandDraft | null>(null);
  const [category, setCategory] = useState<CategoryDraft | null>(null);
  const [removingCategory, setRemovingCategory] = useState<QuickCommandCategory | null>(null);
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    void (async () => {
      const { quickCommands } = await storageGet('sync', 'quickCommands');
      setCategories(normalizeQuickCommands(quickCommands, navigator.language));
    })();
  }, []);

  const persist = (next: QuickCommandCategory[]) => {
    setCategories(next);
    void storageSet('sync', { quickCommands: next });
  };

  const saveCommand = (draft: CommandDraft) => {
    persist(
      categories.map((item) => {
        if (item.id !== draft.categoryId) return item;
        const entry = {
          id: draft.id ?? newId(),
          title: draft.title.trim(),
          content: draft.content,
        };
        return {
          ...item,
          commands: draft.id
            ? item.commands.map((existing) => (existing.id === draft.id ? entry : existing))
            : [...item.commands, entry],
        };
      })
    );
    setCommand(null);
  };

  const removeCommand = (draft: CommandDraft) => {
    persist(
      categories.map((item) =>
        item.id === draft.categoryId
          ? { ...item, commands: item.commands.filter((existing) => existing.id !== draft.id) }
          : item
      )
    );
    setCommand(null);
  };

  const saveCategory = (draft: CategoryDraft) => {
    const name = draft.name.trim();
    persist(
      draft.id
        ? categories.map((item) => (item.id === draft.id ? { ...item, name } : item))
        : [...categories, { id: newId(), name, commands: [] }]
    );
    setCategory(null);
  };

  return (
    <div className="space-y-5">
      <p className="px-1 text-label leading-relaxed text-muted-foreground">
        {t('quickCommandSetting.description')}
      </p>
      {categories.map((item) => {
        const isDefault = item.id === ARTICLE_CATEGORY_ID;
        return (
          <Group
            key={item.id}
            label={item.name}
            note={isDefault ? t('quickCommandSetting.defaultCategoryTip') : undefined}
            action={
              <Menu
                align="end"
                trigger={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="text-muted-foreground"
                    aria-label={t('chat.more')}
                  >
                    <Ellipsis className="size-4" />
                  </Button>
                }
              >
                <MenuItem onClick={() => setCategory({ id: item.id, name: item.name })}>
                  {t('quickCommandSetting.renameCategory')}
                </MenuItem>
                <MenuItem
                  className="text-destructive"
                  disabled={isDefault}
                  onClick={() => setRemovingCategory(item)}
                >
                  {t('quickCommandSetting.deleteCategory')}
                </MenuItem>
              </Menu>
            }
          >
            {item.commands.length === 0 ? (
              <EmptyRow>{t('quickCommandSetting.emptyCategory')}</EmptyRow>
            ) : null}
            {item.commands.map((entry) => (
              <NavRow
                key={entry.id}
                title={entry.title}
                subtitle={entry.content.replace(/\s+/g, ' ')}
                onClick={() => setCommand({ categoryId: item.id, ...entry })}
              />
            ))}
            <ActionRow
              icon={<Plus className="size-4" />}
              onClick={() => setCommand({ categoryId: item.id, title: '', content: '' })}
            >
              {t('quickCommandSetting.addCommand')}
            </ActionRow>
          </Group>
        );
      })}
      <Group>
        <ActionRow
          icon={<FolderPlus className="size-4" />}
          onClick={() => setCategory({ name: '' })}
        >
          {t('quickCommandSetting.addCategory')}
        </ActionRow>
        <ActionRow
          tone="destructive"
          icon={<RotateCcw className="size-4" />}
          onClick={() => setRestoring(true)}
        >
          {t('quickCommandSetting.restoreDefault')}
        </ActionRow>
      </Group>

      <CommandSheet
        open={command != null}
        draft={command}
        onClose={() => setCommand(null)}
        onSave={saveCommand}
        onRemove={removeCommand}
      />
      <CategorySheet
        open={category != null}
        draft={category}
        onClose={() => setCategory(null)}
        onSave={saveCategory}
      />
      <ConfirmDialog
        open={Boolean(removingCategory)}
        onOpenChange={(open) => {
          if (!open) setRemovingCategory(null);
        }}
        title={`${t('quickCommandSetting.deleteCategory')}「${removingCategory?.name ?? ''}」`}
        confirmLabel={t('formAction.delete')}
        cancelLabel={t('formAction.cancel')}
        destructive
        onConfirm={() => {
          if (removingCategory)
            persist(categories.filter((item) => item.id !== removingCategory.id));
          setRemovingCategory(null);
        }}
      />
      <ConfirmDialog
        open={restoring}
        onOpenChange={setRestoring}
        title={t('quickCommandSetting.restoreDefault')}
        description={t('quickCommandSetting.restoreConfirm')}
        confirmLabel={t('quickCommandSetting.restoreDefault')}
        cancelLabel={t('formAction.cancel')}
        destructive
        onConfirm={() => {
          persist(buildDefaultQuickCommands(navigator.language));
          notify.success(t('quickCommandSetting.restoredNow'));
        }}
      />
    </div>
  );
};

function CommandSheet({
  open,
  draft,
  onClose,
  onSave,
  onRemove,
}: {
  open: boolean;
  draft: CommandDraft | null;
  onClose: () => void;
  onSave: (draft: CommandDraft) => void;
  onRemove: (draft: CommandDraft) => void;
}) {
  const { t } = useTranslation();
  const held = useRef(draft);
  if (draft) held.current = draft;
  const current = held.current ?? { categoryId: '', title: '', content: '' };
  const [title, setTitle] = useState(current.title);
  const [content, setContent] = useState(current.content);
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (!open || !draft) return;
    setTitle(draft.title);
    setContent(draft.content);
    setTouched(false);
  }, [open, draft]);
  const titleError =
    touched && !title.trim() ? t('quickCommandSetting.commandTitleRequired') : undefined;
  const contentError =
    touched && !content.trim() ? t('quickCommandSetting.commandContentRequired') : undefined;
  const submit = () => {
    setTouched(true);
    if (!title.trim() || !content.trim()) return;
    onSave({ ...current, title, content });
  };
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={t(current.id ? 'quickCommandSetting.editCommand' : 'quickCommandSetting.addCommand')}
      closeLabel={t('formAction.close')}
      footer={
        <>
          {current.id ? (
            <Button
              variant="ghost"
              className="mr-auto text-destructive"
              onClick={() => onRemove(current)}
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
        <Field label={t('quickCommandSetting.titleLabel')} error={titleError}>
          <Input
            autoFocus={!current.id}
            value={title}
            placeholder={t('quickCommandSetting.commandTitlePlaceholder')}
            onChange={(event) => setTitle(event.target.value)}
          />
        </Field>
        <Field label={t('quickCommandSetting.contentLabel')} error={contentError}>
          <Textarea
            rows={8}
            className="min-h-40"
            value={content}
            placeholder={t('quickCommandSetting.commandContentPlaceholder')}
            onChange={(event) => setContent(event.target.value)}
          />
        </Field>
      </form>
    </Sheet>
  );
}

function CategorySheet({
  open,
  draft,
  onClose,
  onSave,
}: {
  open: boolean;
  draft: CategoryDraft | null;
  onClose: () => void;
  onSave: (draft: CategoryDraft) => void;
}) {
  const { t } = useTranslation();
  const held = useRef(draft);
  if (draft) held.current = draft;
  const current = held.current ?? { name: '' };
  const [name, setName] = useState(current.name);
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (!open || !draft) return;
    setName(draft.name);
    setTouched(false);
  }, [open, draft]);
  const submit = () => {
    setTouched(true);
    if (!name.trim()) return;
    onSave({ ...current, name });
  };
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={t(
        current.id ? 'quickCommandSetting.renameCategory' : 'quickCommandSetting.addCategory'
      )}
      closeLabel={t('formAction.close')}
      footer={
        <Button variant="prominent" onClick={submit}>
          {t('formAction.save')}
        </Button>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Field
          error={
            touched && !name.trim() ? t('quickCommandSetting.categoryNameRequired') : undefined
          }
        >
          <Input
            autoFocus
            value={name}
            placeholder={t('quickCommandSetting.categoryNamePlaceholder')}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
      </form>
    </Sheet>
  );
}

export default QuickCommandSetting;
