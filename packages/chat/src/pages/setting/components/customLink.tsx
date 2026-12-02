import { storageGet, storageSet } from '../../../host';
import { useEffect } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { Button, Field, Input, notify } from '@ddrl/ui';
import { useTranslation } from 'react-i18next';

type LinkItem = { title: string; url: string };
type FormValues = { links: LinkItem[] };

const CustomLink: React.FC = () => {
  const { t } = useTranslation();
  const form = useForm<FormValues>({ defaultValues: { links: [] } });
  const links = useFieldArray({ control: form.control, name: 'links' });

  useEffect(() => {
    void (async () => {
      const { customLinks } = await storageGet('sync', 'customLinks');
      form.reset({ links: Array.isArray(customLinks) ? customLinks : [] });
    })();
  }, [form]);

  return (
    <form
      className="space-y-3"
      onSubmit={form.handleSubmit(async (values) => {
        await storageSet('sync', { customLinks: values.links });
        notify.success(t('formAction.saveSuccess'));
      })}
    >
      <p className="text-sm text-muted-foreground">{t('customLinkSetting.usedForQuickOpen')}</p>
      {links.fields.map((field, index) => (
        <div key={field.id} className="flex items-start gap-2">
          <Field label={`${t('customLinkSetting.link')} ${index + 1}`} error={form.formState.errors.links?.[index]?.title?.message}>
            <Input
              placeholder={t('customLinkSetting.inputTitlePlaceholder')}
              {...form.register(`links.${index}.title`, { required: t('customLinkSetting.inputTitle') })}
            />
          </Field>
          <Field error={form.formState.errors.links?.[index]?.url?.message}>
            <Input
              placeholder={t('customLinkSetting.linkAddress')}
              {...form.register(`links.${index}.url`, {
                required: t('customLinkSetting.inputWebSite'),
                pattern: { value: /^https?:\/\/.+/i, message: t('customLinkSetting.inputWebSitePlaceholder') },
              })}
            />
          </Field>
          <Button type="button" variant="ghost" size="icon" className="mt-6" aria-label={t('formAction.delete')} onClick={() => links.remove(index)}>
            −
          </Button>
        </div>
      ))}
      <Button type="button" variant="secondary" className="w-full" onClick={() => links.append({ title: '', url: '' })}>
        {t('customLinkSetting.addLink')}
      </Button>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={() => form.reset({ links: [] })}>
          {t('formAction.clear')}
        </Button>
        <Button type="submit" variant="prominent">
          {t('formAction.save')}
        </Button>
      </div>
    </form>
  );
};

export default CustomLink;
