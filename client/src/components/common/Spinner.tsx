interface SpinnerProps {
  /** xs=h-3, sm=h-6, md=h-8, lg=h-12 (default) */
  size?: 'xs' | 'sm' | 'md' | 'lg';
  /** Extra classes on the spinner element, e.g. "mx-auto". */
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<SpinnerProps['size']>, string> = {
  xs: 'h-3 w-3',
  sm: 'h-6 w-6',
  md: 'h-8 w-8',
  lg: 'h-12 w-12',
};

/**
 * Canonical loading spinner — maroon (#7C2946) ring, per the design system.
 * Render the surrounding centering wrapper (e.g. `flex justify-center py-20`)
 * at the call site; this component is just the spinning circle.
 */
export default function Spinner({ size = 'lg', className = '' }: SpinnerProps) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={`animate-spin rounded-full border-b-2 border-[#7C2946] ${SIZE_CLASSES[size]} ${className}`.trim()}
    />
  );
}
