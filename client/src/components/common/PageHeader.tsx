import React from 'react';
import InfoBox from './InfoBox';

interface PageHeaderProps {
  title: string;
  infoTitle?: string;
  infoContent?: React.ReactNode;
  badge?: React.ReactNode;
  children?: React.ReactNode;
}

export default function PageHeader({
  title,
  infoTitle,
  infoContent,
  badge,
  children,
}: PageHeaderProps) {
  return (
    <div className="-mt-6 mb-4 -mx-6 px-6 bg-white border-b border-gray-200">
      <div className="flex items-center justify-between py-3.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <h1 className="text-lg font-semibold text-gray-900 truncate">{title}</h1>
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
