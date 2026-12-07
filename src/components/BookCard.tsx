import type { Book } from '../types';
import { BookCover } from './BookCover';

interface BookCardProps {
  book: Book;
  onSelect: (id: string) => void;
}

export function BookCard({ book, onSelect }: BookCardProps) {
  return (
    <article className="book-card">
      <button
        type="button"
        className="book-card__button"
        onClick={() => onSelect(book.id)}
        aria-label={`查看《${book.title}》详情`}
      >
        <BookCover title={book.title} src={book.cover} />
        <span className="book-card__content">
          <span className="book-card__title" title={book.title}>
            {book.title}
          </span>
          <span className="book-card__author">{book.author ?? '作者不详'}</span>
          <span className="book-card__rating">
            {book.rating ? `豆瓣 ${book.rating}` : '暂无评分'}
          </span>
        </span>
      </button>
    </article>
  );
}
