import type { Book, CategoryOption, RawBook, RatingTierId, RatingTierOption } from '../types';

export const ALL_CATEGORIES = '';
export const UNCATEGORIZED = '__uncategorized__';
export const ALL_RATINGS = '';
export const UNRATED = '__unrated__';

interface RatingTierDefinition {
  id: RatingTierId;
  label: string;
  min: number;
}

// 按分数从高到低排列，采用「含下界、不含上界」的半开区间，保证 9.0 等边界值只命中一个档位
export const RATING_TIERS: RatingTierDefinition[] = [
  { id: 'top', label: '9.0 分及以上', min: 9 },
  { id: 'great', label: '8.5–8.9 分', min: 8.5 },
  { id: 'good', label: '8.0–8.4 分', min: 8 },
  { id: 'fair', label: '7.0–7.9 分', min: 7 },
  { id: 'low', label: '7.0 分以下', min: -Infinity },
];

// 分档之外还需支持「暂无评分」，与分类筛选里的「未分类」对应
export type RatingFilter = RatingTierId | typeof ALL_RATINGS | typeof UNRATED;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text || null;
}

function toHttpUrl(value: unknown): string | null {
  const text = toText(value);
  if (!text) return null;

  try {
    const url = new URL(text);
    return url.protocol === 'http:' || url.protocol === 'https:' ? text : null;
  } catch {
    return null;
  }
}

function toCoverPath(value: unknown): string | null {
  const text = toText(value);
  if (!text || !/^covers\/[^/\\]+$/.test(text) || text.includes('..')) return null;
  return text;
}

function toCategories(value: unknown): string[] {
  const values = Array.isArray(value) ? value : [value];
  return [...new Set(values.map(toText).filter((item): item is string => item !== null))];
}

function toRating(value: unknown): string | null {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return toText(value);
}

export function normalizeBook(value: RawBook): Book | null {
  if (!isRecord(value)) return null;
  const id = toText(value.id);
  if (!id) return null;

  return {
    id,
    title: toText(value.title) ?? '未命名书籍',
    author: toText(value.author),
    categories: toCategories(value.categories),
    cover: toCoverPath(value.cover),
    rating: toRating(value.rating),
    doubanUrl: toHttpUrl(value.doubanUrl),
    wereadUrl: toHttpUrl(value.wereadUrl),
    readingStatus: toText(value.readingStatus),
    collectionStatus: toText(value.collectionStatus),
  };
}

export function normalizeLibrary(payload: unknown): Book[] {
  if (!isRecord(payload) || !Array.isArray(payload.books)) {
    throw new Error('书籍数据格式无效');
  }

  const seen = new Set<string>();
  const books: Book[] = [];

  for (const rawBook of payload.books as RawBook[]) {
    const book = normalizeBook(rawBook);
    if (!book || seen.has(book.id)) continue;
    seen.add(book.id);
    books.push(book);
  }

  return books;
}

export function normalizeSearchText(value: string): string {
  return value.normalize('NFKC').trim().toLocaleLowerCase('zh-CN');
}

export function parseRating(value: string | null): number | null {
  if (!value) return null;
  const rating = Number(value.trim());
  if (!Number.isFinite(rating)) return null;
  return rating > 0 && rating <= 10 ? rating : null;
}

export function getRatingTier(rating: string | null): RatingTierId | null {
  const value = parseRating(rating);
  if (value === null) return null;
  return RATING_TIERS.find((tier) => value >= tier.min)?.id ?? null;
}

export function getRatingTierOptions(books: Book[]): RatingTierOption[] {
  const counts = new Map<RatingTierId, number>();

  for (const book of books) {
    const tier = getRatingTier(book.rating);
    if (tier) counts.set(tier, (counts.get(tier) ?? 0) + 1);
  }

  return RATING_TIERS.map(({ id, label }) => ({ value: id, label, count: counts.get(id) ?? 0 }));
}

export function filterBooks(
  books: Book[],
  query: string,
  category: string,
  ratingTier: RatingFilter = ALL_RATINGS,
): Book[] {
  const keyword = normalizeSearchText(query);

  return books.filter((book) => {
    const categoryMatches =
      category === ALL_CATEGORIES ||
      (category === UNCATEGORIZED ? book.categories.length === 0 : book.categories.includes(category));
    const tier = getRatingTier(book.rating);
    const ratingMatches =
      ratingTier === ALL_RATINGS || (ratingTier === UNRATED ? tier === null : tier === ratingTier);

    if (!categoryMatches || !ratingMatches) return false;
    if (!keyword) return true;

    const searchable = [book.title, book.author ?? '', ...book.categories].join(' ');
    return normalizeSearchText(searchable).includes(keyword);
  });
}

export function getCategoryOptions(books: Book[]): CategoryOption[] {
  const counts = new Map<string, number>();

  for (const book of books) {
    for (const category of book.categories) {
      counts.set(category, (counts.get(category) ?? 0) + 1);
    }
  }

  return [...counts.entries()]
    .map(([value, count]) => ({ value, label: value, count }))
    .sort((a, b) => a.label.localeCompare(b.label, 'zh-CN'));
}
