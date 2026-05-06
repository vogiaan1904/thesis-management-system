import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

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
  parentTitle,
  parentPath,
}: PageHeaderProps) {
  const navigate = useNavigate();

  if (!badge && !children && !parentPath) return null;

  return (
    <div className="-mt-6 mb-4 -mx-6 px-6 bg-white border-b border-gray-200">
      <div className="flex items-center justify-between py-3.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {parentPath && (
            <button
              onClick={() => navigate(parentPath)}
              className="flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-[#7C2946] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} />
              {parentTitle || 'Back'}
            </button>
          )}
          {badge}
        </div>
        {children && (
          <div className="flex items-center gap-2 flex-shrink-0">{children}</div>
        )}
      </div>
    </div>
  );
}
