export function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <span className="inline-flex text-gold" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
          <defs>
            <linearGradient id={`s${i}-${rating}`}>
              <stop offset={`${Math.max(0, Math.min(1, rating - i + 1)) * 100}%`} stopColor="currentColor" />
              <stop offset="0" stopColor="#e5d6cc" />
            </linearGradient>
          </defs>
          <path
            fill={`url(#s${i}-${rating})`}
            d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L10 14.8l-5.2 2.8 1-5.8L1.5 7.7l5.9-.8z"
          />
        </svg>
      ))}
    </span>
  );
}
