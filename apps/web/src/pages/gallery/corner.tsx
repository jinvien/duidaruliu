import { useState } from 'react';

import { cn } from '@ddrl/ui';

import { Section } from './stage';

import './corner.css';

const PRESETS = [6, 12, 16, 24, 28, 32, 40, 48];
const HEIGHTS = [
  { label: '矮', className: 'h-8' },
  { label: '中', className: 'h-24' },
  { label: '高', className: 'h-60' },
];

function Shape({
  radius,
  curve,
  className,
}: {
  radius: number;
  /** 不传时是标准圆弧。传入的是 superellipse 的指数，1 与圆弧重合，略大一点过渡更缓。 */
  curve?: number;
  className?: string;
}) {
  return (
    <div
      className={cn('border border-line bg-fill', curve !== undefined && 'corner-curve', className)}
      style={{ borderRadius: radius, ['--corner-k' as string]: curve }}
    />
  );
}

export function Corner() {
  const [radius, setRadius] = useState(32);
  const [curve, setCurve] = useState(1.4);

  return (
    <Section id="corner">
      <div className="space-y-3">
        {(
          [
            ['圆弧', '现行', undefined],
            ['试调', '', curve],
          ] as const
        ).map(([label, mark, value]) => (
          <div
            key={label}
            className="grid grid-cols-[3rem_repeat(8,minmax(0,1fr))] items-start gap-2"
          >
            <span className="pt-2 text-xs leading-tight text-muted-foreground">
              {label}
              {mark ? (
                <span className="mt-0.5 block font-medium text-foreground">{mark}</span>
              ) : null}
            </span>
            {PRESETS.map((item) => (
              <div key={item} className="flex flex-col items-center gap-1.5">
                <Shape radius={item} curve={value} className="aspect-square w-full" />
                {value === undefined ? (
                  <span className="text-xs text-muted-foreground">{item}</span>
                ) : null}
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="space-y-4 rounded-card border border-line p-4">
        <label className="block space-y-2">
          <span className="flex items-center justify-between text-label">
            <span>半径</span>
            <span className="text-muted-foreground">{radius}px</span>
          </span>
          <input
            type="range"
            min={0}
            max={64}
            value={radius}
            aria-label="半径"
            className="w-full accent-brand"
            onChange={(event) => setRadius(Number(event.target.value))}
          />
        </label>
        <label className="block space-y-2">
          <span className="flex items-center justify-between text-label">
            <span>曲线</span>
            <span className="text-muted-foreground">{curve.toFixed(2)}</span>
          </span>
          <input
            type="range"
            min={1}
            max={2}
            step={0.05}
            value={curve}
            aria-label="曲线"
            className="w-full accent-brand"
            onChange={(event) => setCurve(Number(event.target.value))}
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">圆弧 · 现行方案 · {radius}px</p>
            <div className="flex items-center gap-3">
              <Shape radius={radius} className="size-16" />
              <Shape radius={radius} className="h-16 flex-1" />
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              试调曲线 · 半径 {radius}px · {curve.toFixed(2)}
            </p>
            <div className="flex items-center gap-3">
              <Shape radius={radius} curve={curve} className="size-16" />
              <Shape radius={radius} curve={curve} className="h-16 flex-1" />
            </div>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {(
            [
              ['圆弧 · 现行方案', undefined],
              [`试调曲线 · ${curve.toFixed(2)}`, curve],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="space-y-2">
              <p className="text-xs text-muted-foreground">{label}</p>
              {HEIGHTS.map((item) => (
                <div key={item.label} className="flex items-start gap-2">
                  <span className="w-4 shrink-0 pt-1 text-xs text-muted-foreground">
                    {item.label}
                  </span>
                  <Shape
                    radius={radius}
                    curve={value}
                    className={cn('min-w-0 flex-1', item.className)}
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}
