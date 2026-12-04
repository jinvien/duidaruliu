import type { ImagePreviewItem } from '@ddrl/ui';

import { PreviewImageButton } from './ImagePreview';

/** 外框用卡片圆角，内边距 8，图片贴边后内圆角跟着外框走。 */
const FRAME = 'w-fit max-w-full self-end rounded-card border border-line p-2';
/** 一行正好四张。线框跟着这一行收，不会被撑满后把空隙留在左边。 */
const ROW = 'flex w-fit max-w-[calc(3.5rem*4+0.25rem*3)] flex-wrap justify-end gap-1';

const INNER_RADIUS = { ['--inner-radius' as string]: 'calc(var(--radius-card) - 0.5rem)' };

export default function SentImageFrame({
  images,
  onOpen,
  onError,
}: {
  images: ImagePreviewItem[];
  onOpen: (index: number) => void;
  onError?: (index: number) => void;
}) {
  if (!images.length) return null;
  const only = images.length === 1 ? images[0] : undefined;
  return (
    <div className={FRAME} style={INNER_RADIUS}>
      {only ? (
        <PreviewImageButton
          alt={only.alt}
          className="block overflow-hidden rounded-(--inner-radius) bg-fill"
          onClick={() => onOpen(0)}
        >
          <img
            src={only.src}
            alt=""
            className="block max-h-32 max-w-48 object-contain"
            onError={() => onError?.(0)}
          />
        </PreviewImageButton>
      ) : (
        <div className={ROW}>
          {images.map((image, index) => (
            <PreviewImageButton
              key={index}
              alt={image.alt}
              className="size-14 shrink-0 overflow-hidden rounded-(--inner-radius) bg-fill"
              onClick={() => onOpen(index)}
            >
              <img
                src={image.src}
                alt=""
                className="size-full object-cover"
                onError={() => onError?.(index)}
              />
            </PreviewImageButton>
          ))}
        </div>
      )}
    </div>
  );
}
