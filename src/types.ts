export interface RawBook {
  id?: unknown;
  title?: unknown;
  author?: unknown;
  categories?: unknown;
  cover?: unknown;
  rating?: unknown;
  doubanUrl?: unknown;
  wereadUrl?: unknown;
  readingStatus?: unknown;
  collectionStatus?: unknown;
}

export interface Book {
  id: string;
  title: string;
  author: string | null;
  categories: string[];
  cover: string | null;
  rating: string | null;
  doubanUrl: string | null;
  wereadUrl: string | null;
  readingStatus: string | null;
  collectionStatus: string | null;
}

export interface BooksResponse {
  generatedAt: string;
  total: number;
  books: RawBook[];
}

export interface CategoryOption {
  value: string;
  label: string;
  count: number;
}

export type RatingTierId = 'top' | 'great' | 'good' | 'fair' | 'low';

export interface RatingTierOption {
  value: RatingTierId;
  label: string;
  count: number;
}
