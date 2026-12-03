import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * 自定义的字号和圆角档要告诉 tailwind-merge。否则 text-label 会被当成文字颜色，
 * 和 text-white 互相覆盖；rounded-card 也不会被后面的 rounded-full 盖掉。
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['micro', 'label', 'body', 'title'],
      radius: ['xs', 'control', 'media', 'bubble', 'card', 'float', 'sheet'],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
