import type { Book } from '../types';
import { parseRating } from '../lib/books';
import { BookCover } from './BookCover';
import { RatingStars } from './RatingStars';

interface BookCardProps {
  book: Book;
  onSelect: (id: string) => void;
}

export function BookCard({ book, onSelect }: BookCardProps) {
  const rating = parseRating(book.rating);
  const ratingLabel = book.rating ? `，豆瓣 ${book.rating} 分` : '';

  return (
    <article className="book-card">
      <button
        type="button"
        className="book-card__button"
        onClick={() => onSelect(book.id)}
        aria-label={`查看《${book.title}》详情${ratingLabel}`}
      >
        <BookCover title={book.title} src={book.cover} />
        <span className="book-card__content">
          <span className="book-card__title" title={book.title}>
            {book.title}
          </span>
          <span className="book-card__author">{book.author ?? '作者不详'}</span>
          {rating !== null ? (
            <span className="book-card__rating">
              <RatingStars rating={rating} />
              <span className="book-card__rating-value">{book.rating}</span>
            </span>
          ) : (
            <span className="book-card__rating">暂无评分</span>
          )}
        </span>
      </button>
    </article>
  );
}
