import { X } from 'lucide-react';

import { cn } from '../../lib/utils';

/**
 * 药丸统一件。四态共用一套几何：
 * - 默认：快捷入口、建议标签。
 * - 选中（selected）：单选结果，如当前模型。
 * - 开关（pressable + aria-pressed）：可点开点关的行内开关。
 * - 可移除（onRemove）：输入框里的标签。
 */
function Chip({
  selected,
  icon,
  size = 'md',
  className,
  children,
  onRemove,
  ...props
}: Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  children: React.ReactNode;
  /** 单选选中态。 */
  selected?: boolean;
  /** 点叉移除，展示在文本之后。 */
  onRemove?: () => void;
  icon?: React.ReactNode;
  size?: 'sm' | 'md';
}) {
  const removableMode = onRemove !== undefined;
  return (
    <button
      type="button"
      className={cn(
        'inline-flex items-center gap-1 rounded-full outline-none transition-colors duration-150',
        'focus-visible:ring-2 focus-visible:ring-brand/40 disabled:cursor-not-allowed disabled:opacity-40',
        size === 'sm' ? 'h-6 text-xs' : 'h-7 text-label',
        removableMode
          ? 'bg-fill-hover pr-1.5 pl-2.5 hover:bg-fill-pressed'
          : selected
            ? 'bg-brand px-3 text-white'
            : 'bg-fill px-3 hover:bg-fill-hover active:bg-fill-pressed',
        props['aria-pressed'] === true && !selected ? 'bg-brand text-white hover:bg-brand' : '',
        className
      )}
      {...props}
    >
      {icon}
      <span className="min-w-0 truncate">{children}</span>
      {removableMode ? (
        <span className="flex size-4 shrink-0 items-center justify-center rounded-full text-muted-foreground [&_svg]:size-3">
          <X />
        </span>
      ) : null}
    </button>
  );
}

export { Chip };
