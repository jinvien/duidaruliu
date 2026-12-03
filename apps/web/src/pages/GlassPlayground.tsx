import { useEffect, useState } from 'react';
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
import { AddIcon, ArrowDownIcon, EllipsisIcon, LightbulbIcon } from 'tdesign-icons-react';

type Level = 'clear' | 'regular' | 'solid';
type Variant = 'regular' | 'clear' | 'thick';
type Material = 'regular' | 'clear';
type Refraction = 'rest' | 'interactive' | 'always';
type Bg = 'none' | 'sky' | 'aurora' | 'dusk';

const SURFACES: { variant: Variant; note: string }[] = [
  { variant: 'regular', note: '菜单、气泡、输入区' },
  { variant: 'clear', note: '单独指定的更透表面' },
  { variant: 'thick', note: '底部弹窗、确认框、历史侧栏' },
];

const LINES = Array.from({ length: 24 }, (_, i) =>
  i % 3 === 0
    ? `第 ${i + 1} 段：玻璃之下滚过的内容，在接近标题栏时应当渐渐变得柔和，而不是被一块色带盖住。`
    : i % 3 === 1
      ? 'The quick brown fox jumps over the lazy dog. Text that scrolls under a bar should soften as it nears it.'
      : '代码片段 const glass = useGlass({ variant: "regular" }); 以及一些 **加粗** 的内容。'
);

function Control({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

export default function GlassPlayground() {
  const [level, setLevel] = useState<Level>('regular');
  const [variant, setVariant] = useState<Variant>('regular');
  const [material, setMaterial] = useState<Material>('regular');
  const [refraction, setRefraction] = useState<Refraction>('interactive');
  const [bg, setBg] = useState<Bg>('aurora');
  const [dark, setDark] = useState(false);
  const [wifi, setWifi] = useState(true);
  const [bt, setBt] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.glass = level;
    root.dataset.glassMaterial = material;
    root.dataset.glassRefraction = refraction;
    root.classList.toggle('dark', dark);
    if (bg === 'none') delete root.dataset.bg;
    else root.dataset.bg = bg;
  }, [level, material, refraction, dark, bg]);

  return (
    <div className="chat-canvas min-h-screen p-8">
      <div className="mx-auto flex max-w-4xl flex-col gap-6">
        <h1 className="text-2xl font-semibold">Liquid Glass</h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 text-sm" data-testid="controls">
          <Control label="透明度">
            <Segmented
              value={level}
              onChange={setLevel}
              options={[
                { value: 'clear', label: '透明' },
                { value: 'regular', label: '标准' },
                { value: 'solid', label: '着色' },
              ]}
            />
          </Control>
          <Control label="表面">
            <Segmented
              value={variant}
              onChange={setVariant}
              options={[
                { value: 'regular', label: 'regular' },
                { value: 'clear', label: 'clear' },
                { value: 'thick', label: 'thick' },
              ]}
            />
          </Control>
          <Control label="材质">
            <Segmented
              value={material}
              onChange={setMaterial}
              options={[
                { value: 'regular', label: '常规' },
                { value: 'clear', label: '清透' },
              ]}
            />
          </Control>
          <Control label="折射">
            <Segmented
              value={refraction}
              onChange={setRefraction}
              options={[
                { value: 'rest', label: '静止' },
                { value: 'interactive', label: '交互' },
                { value: 'always', label: '始终' },
              ]}
            />
          </Control>
          <Control label="背景">
            <Segmented
              value={bg}
              onChange={setBg}
              options={[
                { value: 'none', label: '无' },
                { value: 'sky', label: 'sky' },
                { value: 'aurora', label: 'aurora' },
                { value: 'dusk', label: 'dusk' },
              ]}
            />
          </Control>
          <Button variant="secondary" onClick={() => setDark((value) => !value)}>
            {dark ? '浅色' : '深色'}
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {material === 'clear' ? (
            <p className="text-xs text-muted-foreground sm:col-span-3">
              清透会把 regular 和 clear 收成 clear，thick 收到 regular。
            </p>
          ) : null}
          {SURFACES.map((surface) => (
            <GlassSurface
              key={surface.variant}
              variant={surface.variant}
              radius={GLASS_RADIUS.dialog}
              className="p-4"
            >
              <p className="font-medium">{surface.variant}</p>
              <p className="mt-1 text-xs text-muted-foreground">{surface.note}</p>
            </GlassSurface>
          ))}
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <GlassSurface
            variant={variant}
            radius={GLASS_RADIUS.sheet}
            className="p-6"
            data-testid="surface"
          >
            <p className="text-lg font-semibold">浮动表面 · {variant}</p>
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

          <GlassSurface
            variant="thick"
            radius={GLASS_RADIUS.dialog}
            className="p-4"
            data-testid="settings"
          >
            <p className="pb-1 text-xs text-muted-foreground">thick</p>
            <div className="flex items-center justify-between py-2">
              <span>Wi-Fi</span>
              <Switch checked={wifi} onCheckedChange={setWifi} aria-label="Wi-Fi" />
            </div>
            <div className="flex items-center justify-between py-2">
              <span>蓝牙</span>
              <Switch checked={bt} onCheckedChange={setBt} aria-label="蓝牙" />
            </div>
            <div className="flex items-center justify-between py-2">
              <span>主题</span>
              <Segmented
                value={dark ? 'dark' : 'light'}
                onChange={(next) => setDark(next === 'dark')}
                options={[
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
        </div>

        <div
          className="relative h-[420px] overflow-hidden rounded-sheet bg-background/40 shadow-[0_0_0_0.5px_var(--border)]"
          data-testid="scroller"
        >
          <div className="h-full overflow-y-auto px-6 pt-(--overlay-inset) pb-24">
            {LINES.map((line, i) => (
              <p key={i} className="py-1.5 text-body leading-relaxed">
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
      </div>
    </div>
  );
}
