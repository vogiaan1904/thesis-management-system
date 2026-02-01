import { useState, useRef, useEffect } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface CollapsibleTextProps {
  text: string;
  maxLines?: number;
  className?: string;
  expandLabel?: string;
  collapseLabel?: string;
  preserveWhitespace?: boolean;
}

/**
 * CollapsibleText - Display long text with expand/collapse functionality.
 *
 * Features:
 * - Truncates text to specified number of lines
 * - Smooth expand/collapse animation
 * - Preserves whitespace and line breaks
 * - Shows "Read more" / "Show less" toggle
 */
export default function CollapsibleText({
  text,
  maxLines = 3,
  className = '',
  expandLabel = 'Read more',
  collapseLabel = 'Show less',
  preserveWhitespace = true,
}: CollapsibleTextProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [needsTruncation, setNeedsTruncation] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);

  // Check if text needs truncation
  useEffect(() => {
    if (!measureRef.current || !contentRef.current) return;

    const lineHeight = 24; // Approximate line height for text-sm
    const maxHeight = maxLines * lineHeight;
    const actualHeight = measureRef.current.scrollHeight;

    setNeedsTruncation(actualHeight > maxHeight);
  }, [text, maxLines]);

  if (!text) {
    return <span className="text-gray-400 italic">Not specified</span>;
  }

  return (
    <div className={className}>
      {/* Hidden measure element */}
      <div
        ref={measureRef}
        className="absolute invisible h-0 overflow-hidden"
        style={{ whiteSpace: preserveWhitespace ? 'pre-wrap' : 'normal' }}
      >
        {text}
      </div>

      {/* Visible content */}
      <div
        ref={contentRef}
        className={`
          text-sm text-gray-700 leading-relaxed
          transition-all duration-300 ease-in-out
          ${!isExpanded && needsTruncation ? 'line-clamp-3' : ''}
        `}
        style={{
          whiteSpace: preserveWhitespace ? 'pre-wrap' : 'normal',
          wordBreak: 'break-word',
        }}
      >
        {text}
      </div>

      {/* Expand/Collapse toggle */}
      {needsTruncation && (
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-[#7C2946] hover:text-[#5a1d33] transition-colors"
        >
          {isExpanded ? (
            <>
              {collapseLabel}
              <ChevronUp className="h-4 w-4" strokeWidth={1.5} />
            </>
          ) : (
            <>
              {expandLabel}
              <ChevronDown className="h-4 w-4" strokeWidth={1.5} />
            </>
          )}
        </button>
      )}
    </div>
  );
}

/**
 * FormattedLongText - Display long text with proper formatting for read-only views.
 * Use this for displaying Goals/Requirements in detail modals and cards.
 */
export function FormattedLongText({
  text,
  className = '',
  emptyText = 'Not specified',
}: {
  text?: string | null;
  className?: string;
  emptyText?: string;
}) {
  if (!text) {
    return <span className="text-gray-400 italic">{emptyText}</span>;
  }

  return (
    <div
      className={`text-sm text-gray-700 leading-relaxed whitespace-pre-wrap break-words ${className}`}
    >
      {text}
    </div>
  );
}
