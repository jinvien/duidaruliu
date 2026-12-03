import {
  createContext,
  useContext,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { AddIcon, ArrowUpIcon } from 'tdesign-icons-react';

import { cn, GLASS_RADIUS, Segmented } from '@ddrl/ui';

import { Section, Specimen } from './stage';

import './radius.css';

/**
 * 连续曲率用 CSS squircle（|x|⁴ + |y|⁴ = r⁴），和玻璃内核的超椭圆是同一条曲线。
 * 半径按 45° 处的切入深度和同半径圆弧相等来放大，约 1.84 倍。
 */
const SCALE = (1 - Math.SQRT1_2) / (1 - 2 ** -0.25);
const TOKENS = ['xs', 'control', 'media', 'bubble', 'card', 'float', 'sheet'];

const SmoothContext = createContext(false);

function smoothTokens() {
  const root = getComputedStyle(document.documentElement);
  return Object.fromEntries(
    TOKENS.map((name) => {
      const value = parseFloat(root.getPropertyValue(`--radius-${name}`));
      return [`--radius-${name}`, `${value * SCALE}px`];
    })
  ) as CSSProperties;
}

/** 普通底色的容器，按 GlassSurface 的方式给子元素算 --inner-radius。 */
function Surface({
  r,
  pad,
  className,
  children,
}: {
  r: number;
  pad: number;
  className?: string;
  children: ReactNode;
}) {
  const outer = useContext(SmoothContext) ? r * SCALE : r;
  return (
    <div
      className={cn('radius-surface border border-line bg-background', className)}
      style={{
        borderRadius: outer,
        padding: pad,
        ['--inner-radius' as string]: `${Math.max(0, outer - pad)}px`,
      }}
    >
      {children}
    </div>
  );
}

const SHAPES: { label: string; rule: string; items: [string, string][]; demo: ReactNode }[] = [
  {
    label: '胶囊',
    rule: '可点击的单行控件，圆角是高度的一半，不论多高。',
    items: [
      ['按钮、药丸、分段、徽章、下拉、引用行', 'rounded-full'],
      ['图标块、图标按钮', '圆形'],
    ],
    demo: (
      <div className="flex flex-col items-start gap-2">
        {['h-8', 'h-10', 'h-14'].map((height) => (
          <span
            key={height}
            className={`flex items-center rounded-full bg-fill-hover px-4 ${height}`}
          >
            <span className="text-sm">联网搜索</span>
          </span>
        ))}
      </div>
    ),
  },
  {
    label: '固定',
    rule: '同一组共用一个圆角，元素变高也不再变大。文字容器取单行高度的一半，一行时就是胶囊；卡片取一行设置的一半；图片是内容，固定用小圆角；输入框在桌面的密集布局里不用胶囊。',
    items: [
      ['行内代码', 'xs · 6'],
      ['输入框、工具提示、菜单项、缩略图', 'control · 12'],
      ['正文大图', 'media · 16'],
      ['提示、用户气泡', 'bubble · 20'],
      ['卡片、设置分组、代码块、表格、通知', 'card · 24'],
    ],
    demo: (
      <div className="space-y-2">
        <div className="flex flex-col items-end gap-2">
          <div className="rounded-bubble bg-brand px-3 py-2 text-sm leading-relaxed text-white">
            帮我总结这页
          </div>
          <div className="max-w-56 rounded-bubble bg-brand px-3 py-2 text-sm leading-relaxed text-white">
            换行以后，四个角还是同一段弧线
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex h-10 min-w-0 flex-1 items-center rounded-control border border-line px-3 text-sm text-muted-foreground">
            服务地址
          </div>
          <div className="size-14 shrink-0 rounded-control bg-fill-hover" />
        </div>
        <div className="overflow-hidden rounded-card bg-fill">
          {['联网搜索', '显示用量'].map((item) => (
            <div
              key={item}
              className="flex min-h-12 items-center border-b border-line px-3 text-sm last:border-0"
            >
              {item}
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    label: '同心',
    rule: '贴边的子元素：内圆角 = 外圆角 − 内边距。内边距取外圆角的四成左右，内圆角落在六成左右；子元素用 rounded-(--inner-radius) 跟随容器。玻璃容器的档位在 GLASS_RADIUS。',
    items: [
      ['菜单、气泡、斜杠命令', 'popover · 20，内边距 8'],
      ['历史侧栏', 'panel · 24，内边距 8'],
      ['输入区、审批卡；附件卡用 float', 'float · 28'],
      ['确认对话框', 'dialog · 32'],
      ['整屏弹层', 'sheet · 28'],
    ],
    demo: (
      <div className="space-y-3">
        <Surface r={GLASS_RADIUS.popover} pad={8} className="max-w-56">
          {['新对话', '重命名', '删除'].map((item, index) => (
            <div
              key={item}
              className={cn(
                'flex h-9 items-center rounded-(--inner-radius) px-3 text-sm',
                index === 0 && 'bg-fill-hover'
              )}
            >
              {item}
            </div>
          ))}
        </Surface>
        <Surface r={GLASS_RADIUS.float} pad={8}>
          <p className="px-2 py-2 text-body text-muted-foreground">问点什么</p>
          <div className="flex items-center justify-between">
            <span className="flex size-10 items-center justify-center rounded-full bg-fill-hover">
              <AddIcon className="size-5" />
            </span>
            <span className="flex size-10 items-center justify-center rounded-full bg-brand text-white">
              <ArrowUpIcon className="size-5" />
            </span>
          </div>
        </Surface>
        <Surface r={GLASS_RADIUS.dialog} pad={16}>
          <p className="text-title font-semibold">删除这段对话？</p>
          <p className="mt-1 text-sm text-muted-foreground">删除后无法恢复</p>
          <div className="mt-4 flex justify-end gap-2">
            <span className="flex h-8 items-center rounded-full px-3 text-label">取消</span>
            <span className="flex h-8 items-center rounded-full bg-danger px-3 text-label text-white">
              删除
            </span>
          </div>
        </Surface>
      </div>
    ),
  },
];

export function Radius() {
  const [curve, setCurve] = useState<'round' | 'smooth'>('round');
  const smooth = curve === 'smooth';
  const tokens = useMemo(() => (smooth ? smoothTokens() : undefined), [smooth]);

  return (
    <Section id="radius">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-label text-muted-foreground">转角</span>
        <Segmented
          value={curve}
          onChange={setCurve}
          options={[
            { value: 'round', label: '圆弧' },
            { value: 'smooth', label: '连续曲率' },
          ]}
        />
        <span className="text-xs text-muted-foreground">
          只作用于本模块。胶囊不变；连续曲率用 squircle，半径放大约 1.84 倍
        </span>
      </div>
      <SmoothContext.Provider value={smooth}>
        <div className={cn('space-y-3', smooth && 'radius-smooth')} style={tokens}>
          {SHAPES.map((shape) => (
            <Specimen key={shape.label} label={shape.label}>
              <div className="grid gap-5 sm:grid-cols-2">
                {shape.demo}
                <div className="space-y-3">
                  <p className="text-label leading-relaxed">{shape.rule}</p>
                  <div className="divide-y divide-line">
                    {shape.items.map(([name, value]) => (
                      <div key={name} className="flex items-baseline justify-between gap-3 py-1.5">
                        <span className="min-w-0 text-label">{name}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </Specimen>
          ))}
        </div>
      </SmoothContext.Provider>
      <p className="text-xs leading-relaxed text-muted-foreground">
        同心演示用普通底色：玻璃的边缘高光按圆弧烘焙，只改 CSS
        转角会和高光错开，落地时要同步切换玻璃内核的转角。依据：
        <a
          href="https://developer.apple.com/videos/play/wwdc2025/356/"
          target="_blank"
          rel="noreferrer"
          className="text-brand"
        >
          WWDC25 · Get to know the new design system
        </a>
        。官方只给三种形状的规则，菜单数值按 macOS 截图实测的比例换算。
      </p>
    </Section>
  );
}
