import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button, Sheet } from '@ddrl/ui';
import { useTranslation } from 'react-i18next';

/**
 * 弹层关闭动画期间继续显示上一次的草稿；每次打开时用新草稿重置表单，
 * 提交过一次之后才显示必填错误。
 */
export function useSheetDraft<T extends object>(open: boolean, draft: T | null, empty: T) {
  const held = useRef(draft);
  if (draft) held.current = draft;
  const current = held.current ?? empty;
  const [values, setValues] = useState<T>(current);
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (!open || !draft) return;
    setValues(draft);
    setTouched(false);
  }, [open, draft]);
  const set = <K extends keyof T>(key: K, value: T[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }));
  return { current, values, set, touched, setTouched };
}

/** 设置页的新增 / 编辑弹层：底部左侧删除、右侧保存，回车提交。 */
export function EditSheet({
  open,
  title,
  onClose,
  onSubmit,
  onRemove,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  onSubmit: () => void;
  /** 只有编辑已有项时才给。 */
  onRemove?: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={title}
      closeLabel={t('formAction.close')}
      footer={
        <>
          {onRemove ? (
            <Button variant="ghost" className="mr-auto text-danger" onClick={onRemove}>
              {t('formAction.delete')}
            </Button>
          ) : null}
          <Button variant="prominent" onClick={onSubmit}>
            {t('formAction.save')}
          </Button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        {children}
      </form>
    </Sheet>
  );
}
