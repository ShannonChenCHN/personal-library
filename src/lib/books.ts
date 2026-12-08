import type { Book, CategoryOption, RawBook } from '../types';

export const ALL_CATEGORIES = '';
export const UNCATEGORIZED = '__uncategorized__';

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

export function filterBooks(books: Book[], query: string, category: string): Book[] {
  const keyword = normalizeSearchText(query);

  return books.filter((book) => {
    const categoryMatches =
      category === ALL_CATEGORIES ||
      (category === UNCATEGORIZED ? book.categories.length === 0 : book.categories.includes(category));

    if (!categoryMatches) return false;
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
