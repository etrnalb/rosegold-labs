// Generated soap-bar artwork so the store looks finished before real product photos exist.
// When a product has an imageUrl, that photo is shown instead.
export function SoapArt({
  color,
  name,
  imageUrl,
  className = "",
}: {
  color: string;
  name: string;
  imageUrl?: string | null;
  className?: string;
}) {
  if (imageUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- admin-provided URLs from any host
    return <img src={imageUrl} alt={name} className={`h-full w-full object-cover ${className}`} />;
  }
  const id = name.replace(/[^a-z0-9]/gi, "");
  return (
    <svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" role="img" aria-label={`${name} soap bar`} className={`h-full w-full ${className}`}>
      <defs>
        <linearGradient id={`bg-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.18" />
          <stop offset="1" stopColor={color} stopOpacity="0.42" />
        </linearGradient>
        <linearGradient id={`bar-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.35" stopColor={color} />
          <stop offset="1" stopColor={color} stopOpacity="0.85" />
        </linearGradient>
        <linearGradient id={`band-${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8e4b55" />
          <stop offset="0.5" stopColor="#d9a38f" />
          <stop offset="1" stopColor="#8e4b55" />
        </linearGradient>
      </defs>
      <rect width="400" height="400" fill={`url(#bg-${id})`} />
      <ellipse cx="200" cy="300" rx="130" ry="18" fill="#2a1f1d" opacity="0.12" />
      <rect x="85" y="140" width="230" height="150" rx="38" fill={`url(#bar-${id})`} />
      <rect x="85" y="140" width="230" height="150" rx="38" fill="none" stroke="#2a1f1d" strokeOpacity="0.08" />
      <rect x="180" y="140" width="40" height="150" fill={`url(#band-${id})`} opacity="0.9" />
      <text x="200" y="222" textAnchor="middle" fontFamily="Georgia, serif" fontSize="15" fill="#fff" letterSpacing="2" transform="rotate(-90 200 215)">
        RGL
      </text>
      <circle cx="120" cy="170" r="6" fill="#fff" opacity="0.5" />
      <circle cx="135" cy="160" r="3" fill="#fff" opacity="0.5" />
    </svg>
  );
}
