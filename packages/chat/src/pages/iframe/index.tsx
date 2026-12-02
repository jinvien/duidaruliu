import { Button, GlassGroup } from '@ddrl/ui';
import { ChevronLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const IframePage: React.FC<{ url: string; onBack: () => void }> = ({ url, onBack }) => {
  const { t } = useTranslation();
  return (
    <div className="flex h-full flex-col bg-background">
      <header className="flex items-center gap-2 px-3 pt-2">
        <GlassGroup>
          <Button variant="glass" size="icon" aria-label={t('chat.backToChat')} onClick={onBack}>
            <ChevronLeft className="size-5" />
          </Button>
        </GlassGroup>
        <div className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{url}</div>
      </header>
      <iframe src={url} className="mt-2 min-h-0 w-full flex-1 border-0" title={url} />
    </div>
  );
};

export default IframePage;
