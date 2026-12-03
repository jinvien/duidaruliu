/** 动效三档，与 globals.css 的 --duration-fast/base/slow 一致。退场一律用 fast。 */
export const MOTION_MS = { fast: 150, base: 220, slow: 380 } as const;

/**
 * 玻璃容器的圆角档位。数值只在这里定义一次，浮层、对话框、输入区统一引用，
 * 不要在调用处手写数字。
 */
export const GLASS_RADIUS = {
  /** 挂在按钮上的菜单、气泡。 */
  menu: 20,
  /** 模型选择这类常驻小浮层。 */
  popover: 20,
  /** 中断式确认卡、审批卡。 */
  dialog: 24,
  /** 输入区这一大块。 */
  composer: 24,
  /** 整屏或半屏 Sheet。 */
  sheet: 28,
} as const;
