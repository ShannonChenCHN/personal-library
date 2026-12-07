import { useState } from 'react';

interface BookCoverProps {
  title: string;
  src: string | null;
  eager?: boolean;
}

export function BookCover({ title, src, eager = false }: BookCoverProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(src) && failedSrc !== src;

  return (
    <div className="book-cover">
      {showImage && src ? (
        <img
          src={src}
          alt={`《${title}》封面`}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <div className="cover-placeholder" role="img" aria-label={`《${title}》暂无封面`}>
          <span>{title}</span>
          <small>PERSONAL LIBRARY</small>
        </div>
      )}
    </div>
  );
}
