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
      className={`px-4 py-2 text-${align} text-xs font-medium text-gray-500 ${className}`}
      title={title}
    >
      {children}
    </th>
  );
}
