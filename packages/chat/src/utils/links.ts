export type LinkItem = { title: string; url: string };

/** 存储里的快捷入口。手改过或旧版本留下的坏条目直接丢掉。 */
export function parseLinks(value: unknown): LinkItem[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is LinkItem =>
      !!item &&
      typeof item === 'object' &&
      typeof item.title === 'string' &&
      typeof item.url === 'string'
  );
}
