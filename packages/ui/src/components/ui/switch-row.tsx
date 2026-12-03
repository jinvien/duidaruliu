import { Switch } from './switch';
import { cn } from '../../lib/utils';

/** 标签 + 说明 + 开关的一行。设置页和模型选择浮层共用，保证「布尔项用开关」这一条随处成立。 */
function SwitchRow({
  label,
  hint,
  checked,
  disabled,
  onCheckedChange,
  className,
  'aria-label': ariaLabel,
}: {
  label: React.ReactNode;
  /** 第二行说明，比如不可用时的原因。 */
  hint?: React.ReactNode;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
  className?: string;
  'aria-label'?: string;
}) {
  return (
    <div className={cn('flex items-center justify-between gap-3 py-1.5', className)}>
      <span className="min-w-0 flex-1">
        <span className={cn('block', disabled ? 'text-muted-foreground' : '')}>{label}</span>
        {hint ? <span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span> : null}
      </span>
      <Switch
        size="sm"
        aria-label={ariaLabel}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
      />
    </div>
  );
}

export { SwitchRow };
