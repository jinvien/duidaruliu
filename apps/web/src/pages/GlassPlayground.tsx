import { useEffect, useState } from 'react';
import { Button, GlassGroup, GlassSurface, Segmented } from '@ddrl/ui';

type Level = 'clear' | 'regular' | 'solid';
type Variant = 'regular' | 'clear';
type Refraction = 'rest' | 'interactive' | 'always';

export default function GlassPlayground() {
  const [level, setLevel] = useState<Level>('regular');
  const [variant, setVariant] = useState<Variant>('regular');
  const [refraction, setRefraction] = useState<Refraction>('interactive');
  const [dark, setDark] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.glass = level;
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.dataset.bg = 'aurora';
  }, [level, dark]);

  return (
    <div className="chat-canvas min-h-screen p-8">
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <h1 className="text-2xl font-semibold">Liquid Glass</h1>
        <div className="flex flex-wrap gap-3 text-sm">
          <Segmented
            value={level}
            onChange={setLevel}
            options={[
              { value: 'clear', label: '透明' },
              { value: 'regular', label: '标准' },
              { value: 'solid', label: '着色' },
            ]}
          />
          <Segmented
            value={variant}
            onChange={setVariant}
            options={[
              { value: 'regular', label: 'regular' },
              { value: 'clear', label: 'clear' },
            ]}
          />
          <Segmented
            value={refraction}
            onChange={setRefraction}
            options={[
              { value: 'rest', label: '静止' },
              { value: 'interactive', label: '交互' },
              { value: 'always', label: '始终' },
            ]}
          />
          <Button variant="secondary" onClick={() => setDark((value) => !value)}>
            {dark ? '浅色' : '深色'}
          </Button>
        </div>
        <GlassSurface variant={variant} refraction={refraction} radius={28} className="p-6">
          <p className="text-lg font-semibold">浮动表面</p>
          <p className="mt-2 text-sm text-muted-foreground">
            悬停或按下时，Chromium 会用位移图折射背后的内容。其他浏览器保持磨砂和高光边。
          </p>
          <div className="mt-4">
            <GlassGroup refraction={refraction}>
              <Button variant="glass" size="sm">
                次要
              </Button>
              <Button variant="prominent" size="sm">
                发送
              </Button>
            </GlassGroup>
          </div>
        </GlassSurface>
      </div>
    </div>
  );
}
