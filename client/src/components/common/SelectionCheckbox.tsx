import { useRef, useEffect } from 'react';

interface SelectionCheckboxProps {
  checked: boolean;
  indeterminate?: boolean;
  onChange: () => void;
  className?: string;
}

export default function SelectionCheckbox({
  checked,
  indeterminate = false,
  onChange,
  className = '',
}: SelectionCheckboxProps) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      onChange={onChange}
      className={`h-3.5 w-3.5 rounded border-gray-300 accent-[#7C2946] cursor-pointer ${className}`}
    />
  );
}
