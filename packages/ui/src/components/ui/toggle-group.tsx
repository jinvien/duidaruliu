import { useLayoutEffect, useRef, useState } from 'react';
import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup as ToggleGroupPrimitive } from '@base-ui/react/toggle-group';

import { cn } from '../../lib/utils';

function Segmented<Value extends string>({
  value,
  onChange,
  options,
  className,
}: {
  value: Value;
  onChange: (value: Value) => void;
  options: { value: Value; label: React.ReactNode }[];
  className?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ x: number; w: number } | null>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const measure = () => {
      const active = root.querySelector<HTMLElement>('[data-pressed]');
      const next = active ? { x: active.offsetLeft, w: active.offsetWidth } : null;
      setThumb((prev) => (prev && next && prev.x === next.x && prev.w === next.w ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, [value, options]);

  return (
    <ToggleGroupPrimitive
      ref={rootRef}
      value={[value]}
      onValueChange={(next) => {
        const picked = next[next.length - 1];
        if (picked) onChange(picked as Value);
      }}
      className={cn('relative inline-flex h-8 shrink-0 rounded-full bg-foreground/8 p-0.5', className)}
    >
      {thumb ? (
        <span
          aria-hidden
          className="absolute top-0.5 bottom-0.5 left-0 rounded-full bg-background shadow-[0_1px_3px_rgba(0,0,0,0.12)] transition-[translate,width] duration-300 ease-[var(--ease-spring)] motion-reduce:transition-none dark:bg-foreground/20"
          style={{ width: thumb.w, translate: `${thumb.x}px 0` }}
        />
      ) : null}
      {options.map((option) => (
        <Toggle
          key={option.value}
          value={option.value}
          className="relative z-[1] rounded-full px-3 text-[13px] whitespace-nowrap text-muted-foreground transition-colors duration-200 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)]/40 data-[pressed]:text-foreground"
        >
          {option.label}
        </Toggle>
      ))}
    </ToggleGroupPrimitive>
  );
}

export { Segmented };
