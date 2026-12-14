interface ShapesLogoProps {
  className?: string;
}

/**
 * 7 dots representing the visible vertices/edges of an isometric 2D cube:
 * 6 outer hexagonal vertices + 1 central meeting vertex.
 */
export function ShapesLogo({ className = 'w-5 h-5' }: ShapesLogoProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      {/* Center meeting vertex */}
      <circle cx="12" cy="12" r="2" />
      {/* 6 outer cube vertices */}
      <circle cx="12" cy="3.2" r="2" />
      <circle cx="19.6" cy="7.6" r="2" />
      <circle cx="19.6" cy="16.4" r="2" />
      <circle cx="12" cy="20.8" r="2" />
      <circle cx="4.4" cy="16.4" r="2" />
      <circle cx="4.4" cy="7.6" r="2" />
    </svg>
  );
}
