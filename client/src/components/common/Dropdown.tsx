import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';

export interface DropdownOption {
  value: string;
  label: string;
}

interface DropdownProps {
  options: DropdownOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  minWidth?: string;
  disabled?: boolean;
}

export default function Dropdown({
  options,
  value,
  onChange,
  placeholder = 'Select...',
  className = '',
  minWidth = '200px',
  disabled = false,
}: DropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  // The menu sizes to its content (see menu className), so it can be wider than
  // a narrow trigger. When the trigger sits near the right viewport edge, a
  // left-anchored menu would overflow off-screen — flip it to right-anchored.
  const [alignRight, setAlignRight] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find(opt => opt.value === value);
  const displayLabel = selectedOption?.label || placeholder;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Measure once the (left-anchored) menu is rendered; flip if it overflows.
  useLayoutEffect(() => {
    if (!isOpen || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    setAlignRight(rect.right > window.innerWidth - 8);
  }, [isOpen]);

  const toggleOpen = () => {
    if (disabled) return;
    if (!isOpen) setAlignRight(false); // reset to left-anchored baseline before measuring
    setIsOpen((prev) => !prev);
  };

  const handleSelect = (optionValue: string) => {
    onChange(optionValue);
    setIsOpen(false);
  };

  return (
    <div ref={ref} className={`relative ${className}`} style={{ minWidth }}>
      <button
        type="button"
        onClick={toggleOpen}
        disabled={disabled}
        className={`w-full flex items-center justify-between px-3 py-2 text-sm border rounded-md transition-colors ${
          disabled
            ? 'bg-gray-50 border-gray-200 text-gray-400 cursor-not-allowed'
            : 'bg-white border-gray-300 hover:bg-gray-50'
        }`}
      >
        <span className={`truncate ${selectedOption ? 'text-gray-900' : 'text-gray-500'}`}>
          {displayLabel}
        </span>
        <ChevronDown
          className={`h-4 w-4 text-gray-400 ml-2 flex-shrink-0 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
          strokeWidth={1.5}
        />
      </button>

      {isOpen && (
        <div
          ref={menuRef}
          style={{ maxWidth: 'min(20rem, calc(100vw - 1rem))' }}
          className={`absolute top-full mt-1 min-w-full w-max bg-white rounded-lg shadow-lg py-1 z-50 max-h-60 overflow-y-auto ${
            alignRight ? 'right-0' : 'left-0'
          }`}
        >
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => handleSelect(option.value)}
              className={`w-full px-4 py-2 text-sm text-left hover:bg-gray-50 flex items-center justify-between transition-colors ${
                value === option.value ? 'bg-gray-50' : ''
              }`}
            >
              <span className="text-gray-900 truncate">{option.label}</span>
              {value === option.value && (
                <Check className="h-4 w-4 text-[#7C2946] flex-shrink-0 ml-2" strokeWidth={1.5} />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
