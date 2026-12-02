import { storageGet, storageSet } from '../../../host';
import { useEffect } from 'react';
import { FormProvider, useFieldArray, useForm, useFormContext } from 'react-hook-form';
import { Button, Field, Input, Textarea, notify } from '@ddrl/ui';
import { useTranslation } from 'react-i18next';

import {
  ARTICLE_CATEGORY_ID,
  buildDefaultQuickCommands,
  newId,
  normalizeQuickCommands,
  type QuickCommandCategory,
} from '../../../utils/quickCommand';

type FormValues = { categories: QuickCommandCategory[] };

const QuickCommandSetting: React.FC = () => {
  const { t } = useTranslation();
  const form = useForm<FormValues>({ defaultValues: { categories: [] } });
  const categories = useFieldArray({ control: form.control, name: 'categories' });

  useEffect(() => {
    void (async () => {
      const { quickCommands } = await storageGet('sync', 'quickCommands');
      form.reset({ categories: normalizeQuickCommands(quickCommands, navigator.language) });
    })();
  }, [form]);

  return (
    <FormProvider {...form}>
      <form
        className="space-y-4"
        onSubmit={form.handleSubmit(async (values) => {
          await storageSet('sync', { quickCommands: values.categories ?? [] });
          notify.success(t('formAction.saveSuccess'));
        })}
      >
        <p className="text-sm text-muted-foreground">{t('quickCommandSetting.description')}</p>
        {categories.fields.map((category, index) => (
          <CategoryEditor key={category.id} index={index} onRemove={() => categories.remove(index)} />
        ))}
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          onClick={() => categories.append({ id: newId(), name: '', commands: [] })}
        >
          {t('quickCommandSetting.addCategory')}
        </Button>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              form.reset({ categories: buildDefaultQuickCommands(navigator.language) });
              notify.info(t('quickCommandSetting.restored'));
            }}
          >
            {t('quickCommandSetting.restoreDefault')}
          </Button>
          <Button type="submit" variant="prominent">
            {t('formAction.save')}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
};

function CategoryEditor({ index, onRemove }: { index: number; onRemove: () => void }) {
  const { t } = useTranslation();
  const form = useFormContext<FormValues>();
  const commands = useFieldArray({ control: form.control, name: `categories.${index}.commands` });
  const isDefault = form.watch(`categories.${index}.id`) === ARTICLE_CATEGORY_ID;
  return (
    <section className="space-y-2 rounded-2xl bg-foreground/5 p-3">
      <div className="flex items-center gap-2">
        <Input
          className="border-0 bg-transparent font-semibold"
          placeholder={t('quickCommandSetting.categoryNamePlaceholder')}
          {...form.register(`categories.${index}.name`, { required: true })}
        />
        <Button type="button" variant="ghost" size="sm" disabled={isDefault} onClick={onRemove}>
          {t('quickCommandSetting.deleteCategory')}
        </Button>
      </div>
      {commands.fields.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t('quickCommandSetting.emptyCategory')}</p>
      ) : null}
      {commands.fields.map((command, commandIndex) => (
        <div key={command.id} className="flex items-start gap-2">
          <Field error={form.formState.errors.categories?.[index]?.commands?.[commandIndex]?.title?.message}>
            <Input
              placeholder={t('quickCommandSetting.commandTitlePlaceholder')}
              {...form.register(`categories.${index}.commands.${commandIndex}.title`, {
                required: t('quickCommandSetting.commandTitleRequired'),
              })}
            />
          </Field>
          <Field error={form.formState.errors.categories?.[index]?.commands?.[commandIndex]?.content?.message}>
            <Textarea
              rows={2}
              placeholder={t('quickCommandSetting.commandContentPlaceholder')}
              {...form.register(`categories.${index}.commands.${commandIndex}.content`, {
                required: t('quickCommandSetting.commandContentRequired'),
              })}
            />
          </Field>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('formAction.delete')}
            onClick={() => commands.remove(commandIndex)}
          >
            −
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="secondary"
        className="w-full"
        onClick={() => commands.append({ id: newId(), title: '', content: '' })}
      >
        {t('quickCommandSetting.addCommand')}
      </Button>
    </section>
  );
}

export default QuickCommandSetting;
