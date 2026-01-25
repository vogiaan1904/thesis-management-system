import React from 'react';
import type { CourseType } from '../../types/enrollment';

interface CourseTypeSelectorProps {
  value: CourseType;
  onChange: (type: CourseType) => void;
}

/**
 * Course Type Selector Component
 * Toggle between PRE_THESIS and THESIS course types
 * - Blue styling for Pre-Thesis
 * - Purple styling for Thesis
 */
export default function CourseTypeSelector({ value, onChange }: CourseTypeSelectorProps) {
  return (
    <div className="flex items-center space-x-2 bg-white border border-gray-200 rounded-lg p-1">
      <button
        type="button"
        onClick={() => onChange('PRE_THESIS')}
        className={`px-4 py-2 text-sm font-normal rounded-md transition-colors ${
          value === 'PRE_THESIS'
            ? 'bg-blue-100 text-blue-800'
            : 'text-gray-600 hover:bg-gray-100'
        }`}
      >
        Pre-Thesis
      </button>
      <button
        type="button"
        onClick={() => onChange('THESIS')}
        className={`px-4 py-2 text-sm font-normal rounded-md transition-colors ${
          value === 'THESIS'
            ? 'bg-purple-100 text-purple-800'
            : 'text-gray-600 hover:bg-gray-100'
        }`}
      >
        Thesis
      </button>
    </div>
  );
}
