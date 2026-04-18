import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight } from 'lucide-react';

interface InfoBoxProps {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
  variant?: 'default' | 'navbar';
}

export default function InfoBox({ title, children, className = '', variant = 'default' }: InfoBoxProps) {
  const [isOpen, setIsOpen] = useState(false);

  // Lock body scroll when panel is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen]);

  return (
    <>
      {/* Inline "Info" trigger */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={
          variant === 'navbar'
            ? `text-xs font-medium text-[#7C2946] hover:text-[#631d38] transition-colors ${className}`
            : `text-xs font-medium text-[#7C2946] hover:text-[#631d38] transition-colors ${className}`
        }
      >
        Info
      </button>

      {/* Right sidebar panel — rendered via portal */}
      {isOpen &&
        createPortal(
          <>
            {/* Backdrop */}
            <div
              className="fixed inset-0 bg-black/20 z-[60] transition-opacity"
              onClick={() => setIsOpen(false)}
            />
            {/* Panel */}
            <div className="fixed top-14 right-0 bottom-0 w-80 bg-white shadow-xl z-[61] flex flex-col animate-slide-in-right">
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 flex-shrink-0">
                <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-1 rounded-md text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
              {/* Content */}
              <div className="flex-1 overflow-y-auto px-5 py-4 text-sm text-gray-600 leading-relaxed">
                {children}
              </div>
            </div>
          </>,
          document.body,
        )}
    </>
  );
}
