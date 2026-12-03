import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { AppToaster, ScrollEdge, Segmented, TooltipProvider } from '@ddrl/ui';

import '../../../../../packages/chat/src/i18n';

import { AppearanceProvider } from './appearance';
import { Basics } from './basics';
import { GROUPS, SECTION_IDS, sectionOf, type SectionId } from './catalog';
import { Forms } from './forms';
import { Glass } from './glass';
import { Overlays } from './overlays';
import { Product } from './product';
import { Quotes } from './quotes';
import { Control, NavButton } from './stage';
import {
  useAppearance,
  type Bg,
  type Level,
  type Material,
  type Refraction,
  type Theme,
} from './useAppearance';

const THEMES: { value: Theme; label: string }[] = [
  { value: 'system', label: '跟随系统' },
  { value: 'light', label: '浅色' },
  { value: 'dark', label: '深色' },
];
const LEVELS: { value: Level; label: string }[] = [
  { value: 'clear', label: '透明' },
  { value: 'regular', label: '标准' },
  { value: 'solid', label: '着色' },
];
const MATERIALS: { value: Material; label: string }[] = [
  { value: 'regular', label: '常规' },
  { value: 'clear', label: '清透' },
];
const REFRACTIONS: { value: Refraction; label: string }[] = [
  { value: 'rest', label: '静止' },
  { value: 'interactive', label: '交互' },
  { value: 'always', label: '始终' },
];
const BACKGROUNDS: { value: Bg; label: string }[] = [
  { value: 'none', label: '无' },
  { value: 'sky', label: '天空' },
  { value: 'aurora', label: '极光' },
  { value: 'dusk', label: '暮色' },
];

function isSection(id: string): id is SectionId {
  return SECTION_IDS.some((item) => item === id);
}

export default function Gallery() {
  return (
    <AppearanceProvider>
      <TooltipProvider>
        <AppToaster />
        <GalleryFrame />
      </TooltipProvider>
    </AppearanceProvider>
  );
}

function GalleryFrame() {
  const appearance = useAppearance();
  const [active, setActive] = useState<SectionId>(() => {
    const id = window.location.hash.slice(1);
    return isSection(id) ? id : 'button';
  });

  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!isSection(id)) return;
    document.getElementById(id)?.scrollIntoView();
  }, []);

  useEffect(() => {
    const nodes = SECTION_IDS.map((id) => document.getElementById(id)).filter(
      (node): node is HTMLElement => node !== null
    );
    const seen = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) seen.add(entry.target.id);
          else seen.delete(entry.target.id);
        }
        const next = SECTION_IDS.find((id) => seen.has(id));
        if (next) setActive(next);
      },
      { rootMargin: '-20% 0px -55% 0px', threshold: [0, 0.25] }
    );
    for (const node of nodes) observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const open = (id: SectionId) => {
    setActive(id);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.replaceState(null, '', `#${id}`);
  };

  return (
    <div className="chat-canvas flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-52 shrink-0 flex-col overflow-y-auto border-r border-line px-3 py-5 md:flex">
        <div className="px-2">
          <p className="text-title font-semibold">组件</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            预览 Chrome 和网页版共用的界面
          </p>
        </div>
        <nav className="mt-5 space-y-4">
          {GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-2 pb-1 text-xs font-semibold text-muted-foreground">{group.label}</p>
              <div className="space-y-0.5">
                {group.items.map((item) => (
                  <NavButton
                    key={item.id}
                    active={active === item.id}
                    className="block w-full truncate"
                    onClick={() => open(item.id)}
                  >
                    {item.label}
                  </NavButton>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <Link to="/" className="mt-6 px-2 text-label text-muted-foreground">
          网站首页
        </Link>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-30 px-4 py-3 sm:px-6">
          <ScrollEdge edge="top" className="z-0" />
          <div className="relative flex flex-col gap-3">
            <nav className="flex gap-1 overflow-x-auto md:hidden">
              {SECTION_IDS.map((id) => {
                const item = sectionOf(id);
                if (!item) return null;
                return (
                  <NavButton
                    key={item.id}
                    active={active === item.id}
                    className="shrink-0"
                    onClick={() => open(item.id)}
                  >
                    {item.label}
                  </NavButton>
                );
              })}
            </nav>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3" data-testid="controls">
              <Control label="外观">
                <Segmented
                  value={appearance.theme}
                  onChange={appearance.setTheme}
                  options={THEMES}
                />
              </Control>
              <Control label="透明度">
                <Segmented
                  value={appearance.level}
                  onChange={appearance.setLevel}
                  options={LEVELS}
                />
              </Control>
              <Control label="材质">
                <Segmented
                  value={appearance.material}
                  onChange={appearance.setMaterial}
                  options={MATERIALS}
                />
              </Control>
              <Control label="折射">
                <Segmented
                  value={appearance.refraction}
                  onChange={appearance.setRefraction}
                  options={REFRACTIONS}
                />
              </Control>
              <Control label="背景">
                <Segmented
                  value={appearance.bg}
                  onChange={appearance.setBg}
                  options={BACKGROUNDS}
                />
              </Control>
            </div>
          </div>
        </div>

        <main className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-4 pb-24 sm:px-6">
          <Basics />
          <Forms />
          <Overlays />
          <Glass />
          <Product />
          <Quotes />
        </main>
      </div>
    </div>
  );
}
