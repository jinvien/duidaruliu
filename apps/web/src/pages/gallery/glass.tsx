import { useState } from 'react';
import { AddIcon, ArrowDownIcon, EllipsisIcon, LightbulbIcon } from 'tdesign-icons-react';

import {
  Button,
  Collapsible,
  GLASS_RADIUS,
  GlassGroup,
  GlassSurface,
  Menu,
  MenuItem,
  MenuSeparator,
  Popover,
  ScrollEdge,
  Segmented,
  Switch,
} from '@ddrl/ui';

import { useAppearance } from './useAppearance';
import { Section, Specimen } from './stage';

const SURFACES: { variant: 'regular' | 'clear' | 'thick'; note: string }[] = [
  { variant: 'regular', note: '菜单、气泡、输入区' },
  { variant: 'clear', note: '单独指定的更透表面' },
  { variant: 'thick', note: '底部弹窗、确认框、历史侧栏' },
];

const LINES = Array.from({ length: 18 }, (_, index) =>
  index % 3 === 0
    ? `第 ${index + 1} 段：玻璃之下滚过的内容，接近标题栏时应当渐渐变柔和。`
    : index % 3 === 1
      ? 'Text that scrolls under a bar should soften as it nears it.'
      : '代码片段 const glass = { variant: "regular" }，以及一些加粗的内容。'
);

export function Glass() {
  const { material, theme, setTheme } = useAppearance();
  const [variant, setVariant] = useState<'regular' | 'clear' | 'thick'>('regular');
  const [wifi, setWifi] = useState(true);
  const [bluetooth, setBluetooth] = useState(false);

  return (
    <>
      <Section id="surface">
        {material === 'clear' ? (
          <p className="text-label text-muted-foreground">
            清透会把 regular 和 clear 收成 clear，thick 收到 regular。
          </p>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-3">
          {SURFACES.map((surface) => (
            <GlassSurface
              key={surface.variant}
              variant={surface.variant}
              radius={GLASS_RADIUS.dialog}
              className="p-4"
            >
              <p className="text-body font-medium">{surface.variant}</p>
              <p className="mt-1 text-xs text-muted-foreground">{surface.note}</p>
            </GlassSurface>
          ))}
        </div>

        <Specimen plain label="浮动表面">
          <div className="mb-3">
            <Segmented
              value={variant}
              onChange={setVariant}
              options={[
                { value: 'regular', label: 'regular' },
                { value: 'clear', label: 'clear' },
                { value: 'thick', label: 'thick' },
              ]}
            />
          </div>
          <GlassSurface variant={variant} radius={GLASS_RADIUS.sheet} className="p-6">
            <p className="text-title font-semibold">浮动表面 · {variant}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              悬停或按下时，Chromium 会用位移图折射背后的内容。其他浏览器保持磨砂和高光边。
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <GlassGroup>
                <Button variant="glass" size="icon" aria-label="新建">
                  <AddIcon className="size-5" />
                </Button>
                <Menu
                  align="end"
                  trigger={
                    <Button variant="glass" size="icon" aria-label="更多">
                      <EllipsisIcon className="size-5" />
                    </Button>
                  }
                >
                  <MenuItem>设置</MenuItem>
                  <MenuItem>导出此对话</MenuItem>
                  <MenuSeparator />
                  <MenuItem checked>跟随系统</MenuItem>
                  <MenuItem checked={false}>浅色</MenuItem>
                  <MenuItem checked={false}>深色</MenuItem>
                </Menu>
              </GlassGroup>
              <Popover
                side="bottom"
                trigger={
                  <Button variant="glass" size="sm">
                    <LightbulbIcon className="size-4" />
                    模型
                  </Button>
                }
              >
                <p className="font-medium">qwen3:8b</p>
                <p className="mt-1 text-muted-foreground">思考 · 工具 · 32K 上下文</p>
              </Popover>
              <Button variant="prominent" size="sm">
                发送
              </Button>
            </div>
          </GlassSurface>
        </Specimen>

        <GlassSurface variant="thick" radius={GLASS_RADIUS.dialog} className="p-4">
          <p className="pb-1 text-xs text-muted-foreground">thick</p>
          <div className="flex items-center justify-between py-2">
            <span>Wi-Fi</span>
            <Switch checked={wifi} onCheckedChange={setWifi} aria-label="Wi-Fi" />
          </div>
          <div className="flex items-center justify-between py-2">
            <span>蓝牙</span>
            <Switch checked={bluetooth} onCheckedChange={setBluetooth} aria-label="蓝牙" />
          </div>
          <div className="flex items-center justify-between gap-3 py-2">
            <span>主题</span>
            <Segmented
              value={theme}
              onChange={setTheme}
              options={[
                { value: 'system', label: '跟随系统' },
                { value: 'light', label: '浅色' },
                { value: 'dark', label: '深色' },
              ]}
            />
          </div>
          <Collapsible title="展开查看更多">
            <p className="pb-2 text-sm text-muted-foreground">
              面板展开时玻璃的高度在每一帧变化，边缘高光应当始终贴合圆角。
            </p>
            <p className="pb-2 text-sm text-muted-foreground">第二行内容，让高度变化更明显。</p>
          </Collapsible>
        </GlassSurface>
      </Section>

      <Section id="scroll-edge">
        <div className="relative h-[420px] overflow-hidden rounded-sheet border border-line">
          <div className="h-full overflow-y-auto px-6 pt-(--overlay-inset) pb-24">
            {LINES.map((line, index) => (
              <p key={index} className="py-1.5 text-body leading-relaxed">
                {line}
              </p>
            ))}
          </div>
          <ScrollEdge edge="top" />
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex h-(--bar-h) items-center gap-2 px-3">
            <div className="pointer-events-auto">
              <GlassGroup>
                <Button variant="glass" size="icon" aria-label="菜单">
                  <EllipsisIcon className="size-5" />
                </Button>
              </GlassGroup>
            </div>
            <div className="flex-1 truncate text-body font-semibold">滚动边缘</div>
          </div>
          <div className="absolute right-4 bottom-4 z-30">
            <GlassSurface radius={999} pressable className="size-10">
              <button
                type="button"
                aria-label="回到底部"
                className="flex size-full items-center justify-center outline-none"
              >
                <ArrowDownIcon className="size-5" />
              </button>
            </GlassSurface>
          </div>
        </div>
      </Section>
    </>
  );
}
