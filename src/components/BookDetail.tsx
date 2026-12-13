import { useEffect, useRef } from 'react';
import type { Book } from '../types';
import { parseRating } from '../lib/books';
import { BookCover } from './BookCover';
import { RatingStars } from './RatingStars';

interface BookDetailProps {
  book: Book;
  onClose: () => void;
}

export function BookDetail({ book, onClose }: BookDetailProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const rating = parseRating(book.rating);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
      if (dialog.open) dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="book-dialog"
      aria-labelledby="book-dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="book-dialog__panel">
        <button type="button" className="dialog-close" onClick={onClose} aria-label="关闭详情" autoFocus>
          ×
        </button>
        <div className="book-dialog__cover">
          <BookCover title={book.title} src={book.cover} eager />
        </div>
        <div className="book-dialog__content">
          <p className="book-dialog__eyebrow">BOOK DETAILS</p>
          <h2 id="book-dialog-title">{book.title}</h2>
          <p className="book-dialog__author">{book.author ?? '作者不详'}</p>
          {rating !== null ? (
            book.doubanUrl ? (
              <a
                className="book-dialog__rating book-dialog__rating--link"
                href={book.doubanUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="在豆瓣查看"
              >
                <span className="book-dialog__rating-source">
                  <img className="brand-icon" src="icons/douban.png" alt="" width="16" height="16" />
                  <span>豆瓣评分</span>
                </span>
                <span className="book-dialog__rating-score">
                  <RatingStars rating={rating} />
                  <strong>{book.rating}</strong>
                </span>
              </a>
            ) : (
              <div className="book-dialog__rating">
                <span className="book-dialog__rating-source">
                  <img className="brand-icon" src="icons/douban.png" alt="" width="16" height="16" />
                  <span>豆瓣评分</span>
                </span>
                <span className="book-dialog__rating-score">
                  <RatingStars rating={rating} />
                  <strong>{book.rating}</strong>
                </span>
              </div>
            )
          ) : (
            <p className="book-dialog__rating-empty">暂无豆瓣评分</p>
          )}

          {book.categories.length > 0 && (
            <ul className="detail-tags" aria-label="书籍分类">
              {book.categories.map((category) => (
                <li key={category}>{category}</li>
              ))}
            </ul>
          )}

          <dl className="detail-list">
            <div>
              <dt>阅读状态</dt>
              <dd>{book.readingStatus ?? '未设置'}</dd>
            </div>
            {book.collectionStatus && (
              <div>
                <dt>收藏状态</dt>
                <dd>{book.collectionStatus}</dd>
              </div>
            )}
          </dl>

          {book.wereadUrl && (
            <div className="detail-links">
              <a className="detail-link" href={book.wereadUrl} target="_blank" rel="noopener noreferrer">
                <img className="brand-icon" src="icons/weread.png" alt="" width="16" height="16" />
                <span>去阅读</span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
