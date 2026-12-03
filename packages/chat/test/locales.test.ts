/// <reference lib="dom" />
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export {};

const here = dirname(fileURLToPath(import.meta.url));
const localeDir = join(here, '../src/assets/locales');
const LANGS = ['zh', 'ja', 'ko', 'es', 'fr', 'ru'] as const;

type Flat = Record<string, string>;

function load(lang: string): Flat {
  const raw = JSON.parse(readFileSync(join(localeDir, lang, 'translate.json'), 'utf8'));
  const flat: Flat = {};
  const walk = (node: unknown, prefix: string) => {
    if (!node || typeof node !== 'object' || Array.isArray(node)) return;
    for (const [key, value] of Object.entries(node)) {
      if (value && typeof value === 'object') walk(value, `${prefix}${key}.`);
      else flat[`${prefix}${key}`] = String(value);
    }
  };
  walk(raw, '');
  return flat;
}

/** i18next 的复数后缀（_one/_other/_2 等）折掉再比：zh/ja/ko 不区分复数，用基础 key。 */
const PLURAL_SUFFIX = /_(one|other|zero|two|few|many|\d+)$/;

function normalizeKeys(flat: Flat): Set<string> {
  return new Set(Object.keys(flat).map((key) => key.replace(PLURAL_SUFFIX, '')));
}

function placeholders(text: string): string[] {
  const found: string[] = [];
  for (const match of text.matchAll(/\{\{\s*([\w.]+)\s*\}\}/g)) found.push(match[1]);
  return found.sort();
}

let failed = 0;

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    failed += 1;
    console.error(`FAIL ${message}`);
  }
}

const en = load('en');
const enKeys = normalizeKeys(en);

for (const lang of LANGS) {
  const flat = load(lang);
  const keys = normalizeKeys(flat);
  const missing = [...enKeys].filter((key) => !keys.has(key));
  const extra = [...keys].filter((key) => !enKeys.has(key));
  assert(missing.length === 0, `${lang}: missing keys ${JSON.stringify(missing)}`);
  assert(extra.length === 0, `${lang}: extra keys ${JSON.stringify(extra)}`);

  // 插值变量必须和 en 一致，否则运行时会把 {{name}} 原样漏给用户。
  for (const [key, value] of Object.entries(flat)) {
    const base = key.replace(PLURAL_SUFFIX, '');
    const reference = en[key] ?? en[base];
    if (reference === undefined) continue;
    assert(
      JSON.stringify(placeholders(value)) === JSON.stringify(placeholders(reference)),
      `${lang}: ${key} placeholders differ from en (${value} vs ${reference})`
    );
  }
}

if (failed) throw new Error(`${failed} locale consistency check(s) failed`);
console.log('locale consistency fixtures passed');
