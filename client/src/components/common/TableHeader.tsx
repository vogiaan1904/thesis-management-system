interface TableHeaderProps {
  children?: React.ReactNode;
  className?: string;
  align?: 'left' | 'center' | 'right';
  title?: string;
}

export default function TableHeader({
  children,
  className = '',
  align = 'left',
  title,
}: TableHeaderProps) {
  return (
    <th
      className={`px-4 py-2 text-${align} text-xs font-semibold text-gray-400 uppercase tracking-wider ${className}`}
      title={title}
    >
      {children}
    </th>
  );
}
