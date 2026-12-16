import { asset } from "@/lib/preview";
// Product image. Uses the product photo when there is one; otherwise draws the
// signature rose-gold tin in the product's color so the store never looks empty.
export function ProductArt({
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
    // eslint-disable-next-line @next/next/no-img-element -- local or admin-provided URLs from any host
    return <img src={asset(imageUrl)} alt={name} loading="lazy" className={`h-full w-full object-cover ${className}`} />;
  }
  const id = name.replace(/[^a-z0-9]/gi, "");
  return (
    <svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" role="img" aria-label={`${name} tin`} className={`h-full w-full ${className}`}>
      <defs>
        <linearGradient id={`bg-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f3efec" />
          <stop offset="1" stopColor="#e3dcd8" />
        </linearGradient>
        <radialGradient id={`balm-${id}`} cx="0.4" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#fff" stopOpacity="0.7" />
          <stop offset="0.5" stopColor={color} />
          <stop offset="1" stopColor={color} stopOpacity="0.85" />
        </radialGradient>
        <linearGradient id={`rim-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e9c2b5" />
          <stop offset="0.5" stopColor="#b76e79" />
          <stop offset="1" stopColor="#8e4b55" />
        </linearGradient>
        <linearGradient id={`lid-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f7d9d6" />
          <stop offset="1" stopColor="#e7b3ae" />
        </linearGradient>
      </defs>
      <rect width="400" height="400" fill={`url(#bg-${id})`} />
      {/* open tin */}
      <circle cx="165" cy="160" r="82" fill="#2a1f1d" opacity="0.12" transform="translate(6 8)" />
      <circle cx="165" cy="160" r="82" fill={`url(#rim-${id})`} />
      <circle cx="165" cy="160" r="72" fill={`url(#balm-${id})`} />
      {/* lid */}
      <circle cx="250" cy="255" r="88" fill="#2a1f1d" opacity="0.12" transform="translate(6 8)" />
      <circle cx="250" cy="255" r="88" fill={`url(#rim-${id})`} />
      <circle cx="250" cy="255" r="80" fill={`url(#lid-${id})`} />
      <circle cx="250" cy="255" r="56" fill="none" stroke="#fff" strokeOpacity="0.8" strokeWidth="3" />
      <text x="250" y="270" textAnchor="middle" fontFamily="Georgia, serif" fontSize="40" fill="#fff" letterSpacing="1">RGL</text>
    </svg>
  );
}
