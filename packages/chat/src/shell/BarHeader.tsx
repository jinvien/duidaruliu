import { Button, GlassGroup, ScrollEdge } from '@ddrl/ui';
import { ChevronLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** 二级页面的顶栏：返回按钮加标题，内容滚到下面时顶边渐隐。设置页和内嵌网页共用。 */
export default function BarHeader({ title, onBack }: { title: string; onBack?: () => void }) {
  const { t } = useTranslation();
  return (
    <header className="sticky top-0 z-10 flex h-(--bar-h) shrink-0 items-center gap-2.5 px-3">
      <ScrollEdge edge="top" className="z-0" />
      {onBack ? (
        <GlassGroup className="relative">
          <Button variant="glass" size="icon" aria-label={t('chat.backToChat')} onClick={onBack}>
            <ChevronLeft className="size-5" />
          </Button>
        </GlassGroup>
      ) : null}
      <h1 className="relative min-w-0 truncate text-title font-semibold">{title}</h1>
    </header>
  );
}
