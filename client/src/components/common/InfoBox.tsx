import React, { useState } from 'react';
import { Info, ChevronDown, ChevronUp } from 'lucide-react';

interface InfoBoxProps {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
}

export default function InfoBox({ title, children, defaultOpen = false, className = '' }: InfoBoxProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className={`rounded-lg border border-gray-200 overflow-hidden ${className}`}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full px-4 py-2 bg-gray-50 flex items-center gap-1.5 hover:bg-gray-100 transition-colors"
      >
        <Info className="h-3.5 w-3.5 text-gray-400 flex-shrink-0" strokeWidth={1.5} />
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider flex-1 text-left">{title}</p>
        {isOpen ? (
          <ChevronUp className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-gray-400" strokeWidth={1.5} />
        )}
      </button>
      {isOpen && (
        <div className="px-4 py-3 text-sm text-gray-600">
          {children}
        </div>
      )}
    </div>
  );
}
