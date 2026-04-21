import React from 'react';

interface PageHeaderProps {
  title: string;
  infoTitle?: string;
  infoContent?: React.ReactNode;
  badge?: React.ReactNode;
  children?: React.ReactNode;
  parentTitle?: string;
  parentPath?: string;
}

export default function PageHeader({
  badge,
  children,
}: PageHeaderProps) {
  if (!badge && !children) return null;

  return (
    <div className="-mt-6 mb-4 -mx-6 px-6 bg-white border-b border-gray-200">
      <div className="flex items-center justify-between py-3.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {badge}
        </div>
        {children && (
          <div className="flex items-center gap-2 flex-shrink-0">{children}</div>
        )}
      </div>
    </div>
  );
}
