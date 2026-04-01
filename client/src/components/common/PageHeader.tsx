import React from 'react';
import { useNavigate } from 'react-router-dom';
import InfoBox from './InfoBox';
import { ChevronRight } from 'lucide-react';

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
  title,
  infoTitle,
  infoContent,
  badge,
  children,
  parentTitle,
  parentPath,
}: PageHeaderProps) {
  const navigate = useNavigate();

  return (
    <div className="-mt-6 mb-4 -mx-6 px-6 bg-white border-b border-gray-200">
      <div className="flex items-center justify-between py-3.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {parentTitle && parentPath ? (
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                onClick={() => navigate(parentPath)}
                className="text-lg font-semibold text-gray-400 hover:text-[#7C2946] transition-colors whitespace-nowrap"
              >
                {parentTitle}
              </button>
              <ChevronRight className="h-4 w-4 text-gray-300 flex-shrink-0" strokeWidth={1.5} />
              <h1 className="text-lg font-semibold text-gray-900 truncate">{title}</h1>
            </div>
          ) : (
            <h1 className="text-lg font-semibold text-gray-900 truncate">{title}</h1>
          )}
          {badge}
          {infoContent && (
            <InfoBox title={infoTitle || title}>{infoContent}</InfoBox>
          )}
        </div>
        {children && (
          <div className="flex items-center gap-2 flex-shrink-0">{children}</div>
        )}
      </div>
    </div>
  );
}
