interface RatingStarsProps {
  rating: number;
}

export function RatingStars({ rating }: RatingStarsProps) {
  const stars = Math.max(0, Math.min(5, Math.round(rating) / 2));
  const percent = (stars / 5) * 100;

  return (
    <span className="rating-stars" aria-hidden="true">
      <span className="rating-stars__base">★★★★★</span>
      <span className="rating-stars__fill" style={{ width: `${percent}%` }}>
        ★★★★★
      </span>
    </span>
  );
}
