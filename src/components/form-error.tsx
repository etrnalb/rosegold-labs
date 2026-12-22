// An error under a form. role="alert" makes screen readers say it when it appears.
export function FormError({ children, className = "" }: { children?: string | null; className?: string }) {
  if (!children) return null;
  return <p role="alert" className={`text-sm text-red-700 ${className}`}>{children}</p>;
}
