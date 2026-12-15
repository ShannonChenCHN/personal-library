import { useEffect, useMemo, useState } from 'react';
import { BookCard } from './components/BookCard';
import { BookDetail } from './components/BookDetail';
import {
  ALL_CATEGORIES,
  ALL_RATINGS,
  filterBooks,
  getCategoryOptions,
  getRatingTier,
  getRatingTierOptions,
  normalizeLibrary,
  UNCATEGORIZED,
  UNRATED,
} from './lib/books';
import type { RatingFilter } from './lib/books';
import type { Book } from './types';

const PAGE_SIZE = 60;
type LoadStatus = 'loading' | 'ready' | 'error';

export default function App() {
  const [books, setBooks] = useState<Book[]>([]);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(ALL_CATEGORIES);
  const [ratingTier, setRatingTier] = useState<RatingFilter>(ALL_RATINGS);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setStatus('loading');

    async function loadBooks() {
      try {
        const response = await fetch('data/books.json', { signal: controller.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const payload: unknown = await response.json();
        const normalizedBooks = normalizeLibrary(payload);
        if (!active) return;
        setBooks(normalizedBooks);
        setStatus('ready');
      } catch (error) {
        if (!active || (error instanceof DOMException && error.name === 'AbortError')) return;
        setStatus('error');
      }
    }

    void loadBooks();
    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadKey]);

  const filteredBooks = useMemo(
    () => filterBooks(books, query, category, ratingTier),
    [books, query, category, ratingTier],
  );
  // 各筛选项的数量按「其它筛选条件已生效、自身除外」统计，
  // 这样选中某一项时括号里的数字就等于当前结果数
  const categoryCountSource = useMemo(
    () => filterBooks(books, query, ALL_CATEGORIES, ratingTier),
    [books, query, ratingTier],
  );
  const ratingTierCountSource = useMemo(
    () => filterBooks(books, query, category, ALL_RATINGS),
    [books, query, category],
  );
  const categoryOptions = useMemo(() => getCategoryOptions(categoryCountSource), [categoryCountSource]);
  const ratingTierOptions = useMemo(() => getRatingTierOptions(ratingTierCountSource), [ratingTierCountSource]);
  const visibleBooks = filteredBooks.slice(0, visibleCount);
  const selectedBook = selectedId ? books.find((book) => book.id === selectedId) : undefined;
  const hasUncategorized = books.some((book) => book.categories.length === 0);
  const uncategorizedCount = categoryCountSource.filter((book) => book.categories.length === 0).length;
  const hasUnrated = books.some((book) => getRatingTier(book.rating) === null);
  const unratedCount = ratingTierCountSource.filter((book) => getRatingTier(book.rating) === null).length;
  const hasFilters =
    Boolean(query.trim()) || category !== ALL_CATEGORIES || ratingTier !== ALL_RATINGS;
  const remaining = Math.max(filteredBooks.length - visibleBooks.length, 0);

  function updateQuery(value: string) {
    setQuery(value);
    setVisibleCount(PAGE_SIZE);
  }

  function updateCategory(value: string) {
    setCategory(value);
    setVisibleCount(PAGE_SIZE);
  }

  function updateRatingTier(value: RatingFilter) {
    setRatingTier(value);
    setVisibleCount(PAGE_SIZE);
  }

  function clearFilters() {
    setQuery('');
    setCategory(ALL_CATEGORIES);
    setRatingTier(ALL_RATINGS);
    setVisibleCount(PAGE_SIZE);
  }

  return (
    <>
      <header className="site-header">
        <div className="header-top">
          <div>
            <p className="site-kicker">PERSONAL LIBRARY</p>
            <h1>私人书架</h1>
          </div>
          <p className="library-count">{status === 'ready' ? `${books.length} 本藏书` : '正在整理'}</p>
        </div>

        <div className="toolbar" aria-label="书籍筛选工具">
          <label className="search-field">
            <span className="sr-only">搜索书名、作者或分类</span>
            <input
              type="search"
              value={query}
              onChange={(event) => updateQuery(event.target.value)}
              placeholder="搜索书名、作者或分类"
              disabled={status !== 'ready'}
            />
          </label>
          <label className="category-field">
            <span className="sr-only">按分类筛选</span>
            <select
              value={category}
              onChange={(event) => updateCategory(event.target.value)}
              disabled={status !== 'ready'}
            >
              <option value={ALL_CATEGORIES}>全部分类</option>
              {categoryOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}（{option.count}）
                </option>
              ))}
              {hasUncategorized && <option value={UNCATEGORIZED}>未分类（{uncategorizedCount}）</option>}
            </select>
          </label>
          <label className="rating-field">
            <span className="sr-only">按豆瓣评分档位筛选</span>
            <select
              value={ratingTier}
              onChange={(event) => updateRatingTier(event.target.value as RatingFilter)}
              disabled={status !== 'ready'}
            >
              <option value={ALL_RATINGS}>全部评分</option>
              {ratingTierOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}（{option.count}）
                </option>
              ))}
              {hasUnrated && <option value={UNRATED}>暂无评分（{unratedCount}）</option>}
            </select>
          </label>
        </div>
      </header>

      <main className="library-main" aria-busy={status === 'loading'}>
        {status === 'loading' && (
          <div className="library-state" role="status">
            <p>正在整理书架…</p>
          </div>
        )}

        {status === 'error' && (
          <div className="library-state" role="alert">
            <h2>暂时无法打开书架</h2>
            <p>书籍数据读取失败，请检查网络或稍后重试。</p>
            <button type="button" className="text-button" onClick={() => setReloadKey((key) => key + 1)}>
              重新加载
            </button>
          </div>
        )}

        {status === 'ready' && (
          <>
            <div className="results-bar">
              <p aria-live="polite">
                {hasFilters ? `找到 ${filteredBooks.length} 本书` : `全部 ${books.length} 本书`}
              </p>
              {hasFilters && (
                <button type="button" className="clear-button" onClick={clearFilters}>
                  清除筛选
                </button>
              )}
            </div>

            {visibleBooks.length > 0 ? (
              <section className="book-grid" aria-label="书籍列表">
                {visibleBooks.map((book) => (
                  <BookCard key={book.id} book={book} onSelect={setSelectedId} />
                ))}
              </section>
            ) : (
              <div className="library-state library-state--empty">
                <h2>没有找到相关书籍</h2>
                <p>换一个关键词或分类试试。</p>
                <button type="button" className="text-button" onClick={clearFilters}>
                  查看全部书籍
                </button>
              </div>
            )}

            {remaining > 0 && (
              <div className="load-more">
                <button type="button" className="text-button" onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}>
                  加载更多
                  <span>还有 {remaining} 本</span>
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {selectedBook && <BookDetail book={selectedBook} onClose={() => setSelectedId(null)} />}
    </>
  );
}
