import { useEffect, useState } from 'react';
import { Button, ConfirmDialog, Field, Input, Menu, MenuItem, Textarea } from '@ddrl/ui';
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
import { EditSheet, useSheetDraft } from './editSheet';
import { ActionRow, EmptyRow, Group, NavRow, PageIntro } from './list';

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
      <PageIntro>{t('quickCommandSetting.description')}</PageIntro>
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
                  className="text-danger"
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
        title={t('quickCommandSetting.deleteCategoryConfirm', {
          name: removingCategory?.name ?? '',
        })}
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
  const { current, values, set, touched, setTouched } = useSheetDraft(open, draft, {
    categoryId: '',
    title: '',
    content: '',
  });
  return (
    <EditSheet
      open={open}
      title={t(current.id ? 'quickCommandSetting.editCommand' : 'quickCommandSetting.addCommand')}
      onClose={onClose}
      onRemove={current.id ? () => onRemove(current) : undefined}
      onSubmit={() => {
        setTouched(true);
        if (!values.title.trim() || !values.content.trim()) return;
        onSave({ ...current, ...values });
      }}
    >
      <Field
        label={t('quickCommandSetting.titleLabel')}
        error={
          touched && !values.title.trim()
            ? t('quickCommandSetting.commandTitleRequired')
            : undefined
        }
      >
        <Input
          autoFocus={!current.id}
          value={values.title}
          placeholder={t('quickCommandSetting.commandTitlePlaceholder')}
          onChange={(event) => set('title', event.target.value)}
        />
      </Field>
      <Field
        label={t('quickCommandSetting.contentLabel')}
        error={
          touched && !values.content.trim()
            ? t('quickCommandSetting.commandContentRequired')
            : undefined
        }
      >
        <Textarea
          rows={8}
          className="min-h-40"
          value={values.content}
          placeholder={t('quickCommandSetting.commandContentPlaceholder')}
          onChange={(event) => set('content', event.target.value)}
        />
      </Field>
    </EditSheet>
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
  const { current, values, set, touched, setTouched } = useSheetDraft(open, draft, { name: '' });
  return (
    <EditSheet
      open={open}
      title={t(
        current.id ? 'quickCommandSetting.renameCategory' : 'quickCommandSetting.addCategory'
      )}
      onClose={onClose}
      onSubmit={() => {
        setTouched(true);
        if (!values.name.trim()) return;
        onSave({ ...current, ...values });
      }}
    >
      <Field
        error={
          touched && !values.name.trim() ? t('quickCommandSetting.categoryNameRequired') : undefined
        }
      >
        <Input
          autoFocus
          value={values.name}
          placeholder={t('quickCommandSetting.categoryNamePlaceholder')}
          onChange={(event) => set('name', event.target.value)}
        />
      </Field>
    </EditSheet>
  );
}

export default QuickCommandSetting;
