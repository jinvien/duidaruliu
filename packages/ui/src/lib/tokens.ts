/** 动效三档，与 globals.css 的 --duration-fast/base/slow 一致。退场一律用 fast。 */
export const MOTION_MS = { fast: 150, base: 220, slow: 380 } as const;

/**
 * 玻璃容器的圆角档位，和 globals.css 的 --radius-* 是同一套数值。外圆角 = 贴边子元素的
 * 圆角 + 内边距，改档位时要一起改 pad 和内边距，内容用 rounded-(--inner-radius) 跟随。
 */
export const GLASS_RADIUS = {
  /** 菜单、气泡、斜杠命令：内边距 8，菜单项 12。 */
  popover: 20,
  /** 历史侧栏：内边距 8，列表项 16。 */
  panel: 24,
  /** 输入区、审批卡：40 的圆按钮 + 内边距 8，小按钮 + 内边距 12。 */
  float: 28,
  /** 确认对话框：小按钮 + 内边距 16。 */
  dialog: 32,
  /** 整屏或半屏 Sheet。 */
  sheet: 28,
} as const;
