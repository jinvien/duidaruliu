import { useState } from 'react';
import { EllipsisIcon, LightbulbIcon } from 'tdesign-icons-react';

import {
  Button,
  ConfirmDialog,
  ImagePreview,
  Menu,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  notify,
  Popover,
  Sheet,
  Tooltip,
} from '@ddrl/ui';

import { Section, Specimen } from './stage';

function swatch(label: string, color: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="640"><rect width="100%" height="100%" fill="${color}"/><text x="50%" y="52%" fill="white" font-size="96" font-family="sans-serif" text-anchor="middle">${label}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const FIGURES = [
  { src: swatch('一', '#3b6cff'), alt: '第一张' },
  { src: swatch('二', '#7a4dff'), alt: '第二张' },
];

export function Overlays() {
  const [theme, setTheme] = useState('system');
  const [sheet, setSheet] = useState<'bottom' | 'left' | 'full'>('bottom');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [confirmMode, setConfirmMode] = useState<'plain' | 'danger'>('plain');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmResult, setConfirmResult] = useState('');
  const [imageIndex, setImageIndex] = useState<number | null>(null);

  const openSheet = (side: 'bottom' | 'left' | 'full') => {
    setSheet(side);
    setSheetOpen(true);
  };
  const openConfirm = (mode: 'plain' | 'danger') => {
    setConfirmMode(mode);
    setConfirmOpen(true);
  };

  return (
    <>
      <Section id="menu">
        <Specimen>
          <Menu
            align="start"
            trigger={
              <Button variant="secondary" aria-label="更多">
                <EllipsisIcon className="size-4" />
                更多
              </Button>
            }
          >
            <MenuLabel>外观</MenuLabel>
            <MenuItem checked={theme === 'system'} onClick={() => setTheme('system')}>
              跟随系统
            </MenuItem>
            <MenuItem checked={theme === 'light'} onClick={() => setTheme('light')}>
              浅色
            </MenuItem>
            <MenuItem checked={theme === 'dark'} onClick={() => setTheme('dark')}>
              深色
            </MenuItem>
            <MenuSeparator />
            <MenuItem>导出此对话</MenuItem>
            <MenuItem disabled>设置</MenuItem>
          </Menu>
        </Specimen>
      </Section>

      <Section id="popover">
        <Specimen>
          <Popover
            side="bottom"
            trigger={
              <Button variant="secondary" size="sm">
                <LightbulbIcon className="size-4" />
                模型
              </Button>
            }
          >
            <p className="font-medium">qwen3:8b</p>
            <p className="mt-1 text-muted-foreground">思考 · 工具 · 32K 上下文</p>
          </Popover>
        </Specimen>
      </Section>

      <Section id="tooltip">
        <Specimen>
          <Tooltip content="复制代码">
            <Button variant="secondary" size="sm">
              悬停查看
            </Button>
          </Tooltip>
        </Specimen>
      </Section>

      <Section id="sheet">
        <Specimen>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => openSheet('bottom')}>
              底部
            </Button>
            <Button variant="secondary" onClick={() => openSheet('left')}>
              左侧
            </Button>
            <Button variant="secondary" onClick={() => openSheet('full')}>
              整屏
            </Button>
          </div>
        </Specimen>
        <Sheet
          open={sheetOpen}
          side={sheet}
          title={sheet === 'full' ? '页面' : '用量'}
          description={sheet === 'left' ? '历史' : '这一次回答'}
          closeLabel="关闭"
          onOpenChange={setSheetOpen}
        >
          <p className="text-sm text-muted-foreground">输入 128 token，输出 256 token。</p>
        </Sheet>
      </Section>

      <Section id="confirm">
        <Specimen>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => openConfirm('plain')}>
              覆盖
            </Button>
            <Button variant="destructive" onClick={() => openConfirm('danger')}>
              删除全部
            </Button>
          </div>
          {confirmResult ? (
            <p className="text-label text-muted-foreground">{confirmResult}</p>
          ) : null}
        </Specimen>
        <ConfirmDialog
          open={confirmOpen}
          destructive={confirmMode === 'danger'}
          title={confirmMode === 'danger' ? '删除全部对话？' : '覆盖此对话？'}
          description={confirmMode === 'danger' ? '删除后无法恢复。' : '当前内容会被替换。'}
          confirmLabel={confirmMode === 'danger' ? '删除' : '覆盖'}
          cancelLabel="取消"
          onOpenChange={setConfirmOpen}
          onConfirm={() => setConfirmResult(confirmMode === 'danger' ? '已删除' : '已覆盖')}
        />
      </Section>

      <Section id="images">
        <Specimen>
          <div className="flex gap-2">
            {FIGURES.map((image, index) => (
              <button
                key={image.alt}
                type="button"
                className="size-14 overflow-hidden rounded-control"
                aria-label={`预览${image.alt}`}
                onClick={() => setImageIndex(index)}
              >
                <img src={image.src} alt="" className="size-full object-cover" />
              </button>
            ))}
          </div>
        </Specimen>
        <ImagePreview
          open={imageIndex != null}
          images={FIGURES}
          index={imageIndex ?? 0}
          onIndexChange={setImageIndex}
          onOpenChange={(open) => {
            if (!open) setImageIndex(null);
          }}
          label="图片预览"
          closeLabel="关闭"
          previousLabel="上一张"
          nextLabel="下一张"
          positionLabel={`${(imageIndex ?? 0) + 1} / ${FIGURES.length}`}
          unavailableLabel="无法显示图片"
        />
      </Section>

      <Section id="notify">
        <Specimen>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => notify.success('已复制')}>
              成功
            </Button>
            <Button variant="secondary" onClick={() => notify.info('正在导入')}>
              信息
            </Button>
            <Button variant="secondary" onClick={() => notify.warning('文件较大')}>
              提醒
            </Button>
            <Button variant="secondary" onClick={() => notify.error('无法读取')}>
              失败
            </Button>
          </div>
        </Specimen>
      </Section>
    </>
  );
}
