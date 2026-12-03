import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** 缩略图右上角的移除按钮。待发图片和网页图片共用一种尺寸。 */
export default function ThumbRemoveButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      className="absolute top-0.5 right-0.5 flex size-5 items-center justify-center rounded-full bg-scrim-strong text-white transition-colors duration-150 hover:bg-scrim-stronger"
      aria-label={t('chat.removeImage')}
      onClick={onClick}
    >
      <X className="size-3" />
    </button>
  );
}
