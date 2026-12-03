#!/usr/bin/env node
/**
 * 语义 token 防回归检查：禁止在组件里重新出现硬编码的圆角、字号、填充透明度、
 * 状态色和动效时长。命中时给出应该用的 token 名。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOTS = ['packages/ui/src', 'packages/chat/src', 'apps/web/src'];
const RULES = [
  {
    pattern: /rounded-\[/,
    message:
      'rounded-[...] 不允许：用 rounded-xs/control/media/bubble/card/float/sheet/full 或 rounded-(--inner-radius)',
  },
  {
    pattern: /\brounded(?:-[trblse]{1,2})?-(?:sm|md|lg|xl|2xl|3xl)\b/,
    message: 'rounded-sm/md/lg/xl 已移除：按 /glass#radius 的胶囊、固定、同心取档',
  },
  {
    pattern: /\btext-(?:base|lg|xl|[2-9]xl)\b/,
    only: ['packages/'],
    message: 'text-base/lg/xl 不允许：用 text-micro/xs/label/sm/body/title',
  },
  {
    pattern: /text-\[\d+(?:\.\d+)?px\]/,
    message: 'text-[Npx] 不允许：用 text-micro/xs/label/sm/body/title',
  },
  {
    pattern:
      /(?:bg|hover:bg|active:bg|focus-visible:bg|data-\[[^\]]+\]:bg)-foreground\/(?:[4-9]|1[0-4])\b/,
    message: 'bg-foreground/N (4-14) 不允许：用 bg-fill / bg-fill-hover / bg-fill-pressed',
  },
  {
    pattern: /\bbg-foreground\/\d+\b/,
    message: 'bg-foreground/N 不允许：填充用 bg-fill 阶梯，中性圆点用 bg-muted-foreground',
  },
  {
    pattern: /\bbg-black\/\d+\b/,
    message: 'bg-black/N 不允许：用 bg-scrim / bg-scrim-strong / bg-scrim-stronger',
  },
  {
    pattern: /border-foreground\/\d+\b/,
    message: 'border-foreground/N 不允许：用 border-line',
  },
  {
    pattern: /(?:bg|text|border|ring|focus-visible:ring)-\[var\(--accent-blue\)\]/,
    message:
      'var(--accent-blue) 不允许直接写在类名里：用 bg-brand / text-brand / border-brand / ring-brand',
  },
  {
    pattern: /\b(?:bg|text|border)-destructive\b/,
    message: 'destructive 色已合并：状态色用 danger，destructive 只是 Button 的 variant 名',
  },
  {
    pattern: /\b(?:bg|text|border)-(?:amber|emerald)-\d+/,
    message: 'amber/emerald 不允许：用 warning / success / danger 语义色',
  },
  {
    pattern: /shadow-\[0_1px_2px_rgba\(0,0,0,0\.04\)\]/,
    message: '手写卡片阴影不允许：用 shadow-card',
  },
  {
    pattern: /\bduration-(?!(?:150|220|380)\b)\d+\b/,
    message: '动效只有 150 / 220 / 380 三档',
  },
  {
    pattern: /radius=\{(?!GLASS_RADIUS|999)[0-9]+\}/,
    message: '玻璃容器圆角不允许手写数字：从 @ddrl/ui 导入 GLASS_RADIUS 并引用档位',
  },
];

const hits = [];

function scan(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const stats = statSync(path);
    if (stats.isDirectory()) {
      scan(path);
      continue;
    }
    if (!/\.(ts|tsx)$/.test(name) || name.endsWith('.d.ts')) continue;
    const lines = readFileSync(path, 'utf8').split('\n');
    lines.forEach((line, index) => {
      for (const rule of RULES) {
        if (rule.only && !rule.only.some((prefix) => path.startsWith(prefix))) continue;
        if (rule.pattern.test(line)) {
          hits.push(`${path}:${index + 1}  ${rule.message}\n    ${line.trim()}`);
        }
      }
    });
  }
}

for (const root of ROOTS) scan(root);

if (hits.length) {
  console.error(`style token lint: ${hits.length} violation(s)\n`);
  for (const hit of hits) console.error(hit + '\n');
  process.exit(1);
}
console.log('style token lint passed');
