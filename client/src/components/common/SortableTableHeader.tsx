import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';

interface SortableTableHeaderProps {
  label: string;
  field: string;
  currentSortBy?: string;
  currentSortOrder?: 'asc' | 'desc';
  onSort: (field: string, order: 'asc' | 'desc' | undefined) => void;
  className?: string;
}

export default function SortableTableHeader({
  label,
  field,
  currentSortBy,
  currentSortOrder,
  onSort,
  className = '',
}: SortableTableHeaderProps) {
  const isActive = currentSortBy === field;

  const handleClick = () => {
    if (!isActive) {
      onSort(field, 'asc');
    } else if (currentSortOrder === 'asc') {
      onSort(field, 'desc');
    } else {
      onSort(field, undefined);
    }
  };

  return (
    <th
      className={`px-5 py-2.5 text-left text-[10px] font-semibold text-gray-400 uppercase tracking-wider cursor-pointer select-none hover:text-gray-600 transition-colors ${className}`}
      onClick={handleClick}
    >
      <div className="flex items-center gap-1">
        <span>{label}</span>
        {isActive && currentSortOrder === 'asc' ? (
          <ArrowUp className="h-3 w-3 text-[#7C2946]" strokeWidth={1.5} />
        ) : isActive && currentSortOrder === 'desc' ? (
          <ArrowDown className="h-3 w-3 text-[#7C2946]" strokeWidth={1.5} />
        ) : (
          <ArrowUpDown className="h-3 w-3 text-gray-300" strokeWidth={1.5} />
        )}
      </div>
    </th>
  );
}
