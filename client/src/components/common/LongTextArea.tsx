import { useRef, useEffect, useState } from 'react';

interface LongTextAreaProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  minRows?: number;
  maxRows?: number;
  maxLength?: number;
  showCharCount?: boolean;
  helpText?: string;
  className?: string;
}

/**
 * LongTextArea - Auto-resizing textarea for long-form content like Goals and Requirements.
 *
 * Features:
 * - Auto-resize based on content (between minRows and maxRows)
 * - Optional character count display
 * - Consistent styling with theme
 * - Support for error states
 */
export default function LongTextArea({
  id,
  value,
  onChange,
  placeholder,
  label,
  required = false,
  disabled = false,
  error,
  minRows = 6,
  maxRows = 20,
  maxLength,
  showCharCount = true,
  helpText,
  className = '',
}: LongTextAreaProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isFocused, setIsFocused] = useState(false);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    // Reset height to calculate new height
    textarea.style.height = 'auto';

    // Calculate line height (approximate)
    const lineHeight = 24; // Based on text-sm with normal line height
    const minHeight = minRows * lineHeight;
    const maxHeight = maxRows * lineHeight;

    // Set new height within bounds
    const scrollHeight = textarea.scrollHeight;
    const newHeight = Math.min(Math.max(scrollHeight, minHeight), maxHeight);
    textarea.style.height = `${newHeight}px`;

    // Enable scrolling if content exceeds maxHeight
    textarea.style.overflowY = scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, [value, minRows, maxRows]);

  const charCount = value.length;
  const wordCount = value.trim() ? value.trim().split(/\s+/).length : 0;

  return (
    <div className={className}>
      {label && (
        <label
          htmlFor={id}
          className="block text-sm font-medium text-gray-700 mb-2"
        >
          {label}
          {required && <span className="text-red-500 ml-1">*</span>}
        </label>
      )}

      <div className="relative">
        <textarea
          ref={textareaRef}
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          disabled={disabled}
          maxLength={maxLength}
          placeholder={placeholder}
          className={`
            w-full px-3 py-2.5 text-sm border rounded-md resize-none
            transition-colors duration-200
            focus:outline-none focus:ring-2 focus:ring-[#7C2946] focus:border-[#7C2946]
            ${error ? 'border-red-300' : 'border-gray-300'}
            ${disabled ? 'bg-gray-50 text-gray-500 cursor-not-allowed' : 'bg-white'}
          `}
          style={{
            minHeight: `${minRows * 24}px`,
            lineHeight: '1.5',
          }}
        />
      </div>

      {/* Footer: Help text, character/word count, error */}
      <div className="mt-1.5 flex items-start justify-between gap-4">
        <div className="flex-1">
          {error && (
            <p className="text-sm text-red-600">{error}</p>
          )}
          {helpText && !error && (
            <p className="text-xs text-gray-500">{helpText}</p>
          )}
        </div>

        {showCharCount && (
          <div className={`text-xs flex-shrink-0 transition-opacity ${isFocused ? 'opacity-100' : 'opacity-60'}`}>
            <span className={maxLength && charCount > maxLength * 0.9 ? 'text-amber-600' : 'text-gray-500'}>
              {wordCount} words · {charCount.toLocaleString()}
              {maxLength && ` / ${maxLength.toLocaleString()}`} chars
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
