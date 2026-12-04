import { listMarkdownImages, sameImageSrc } from '../src/utils/markdownImages';

let failed = 0;

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    failed += 1;
    console.error(`FAIL ${message}`);
  }
}

const content = [
  '![甲](https://example.com/a.png)',
  '',
  '`![忽略](https://example.com/inline.png)`',
  '',
  '```',
  '![忽略](https://example.com/code.png)',
  '```',
  '',
  '![乙](https://example.com/b.png)',
  '',
  '```',
  '![忽略](https://example.com/open.png)',
].join('\n');

const images = listMarkdownImages(content);
assert(images.length === 2, 'skips images inside code');
assert(images[0]?.alt === '甲' && images[0]?.src.endsWith('/a.png'), 'keeps the first image');
assert(
  images[1]?.alt === '乙' && images[1]?.src.endsWith('/b.png'),
  'keeps the image after a closed fence'
);
assert(
  sameImageSrc('https://example.com/a%20b.png', 'https://example.com/a b.png'),
  'treats encoded and decoded urls as the same image'
);

if (failed) throw new Error(`${failed} markdown image check(s) failed`);
console.log('markdown image fixtures passed');
