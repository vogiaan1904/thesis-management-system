import React from 'react';
import type { CourseType } from '../../types/enrollment';

interface CourseTypeSelectorProps {
  value: CourseType;
  onChange: (type: CourseType) => void;
}

export default function CourseTypeSelector({ value, onChange }: CourseTypeSelectorProps) {
  return (
    <div className="flex border-b border-gray-200">
      {(['PRE_THESIS', 'THESIS'] as CourseType[]).map((type) => {
        const isActive = value === type;
        const label = type === 'PRE_THESIS' ? 'Pre-Thesis' : 'Thesis';
        return (
          <button
            key={type}
            type="button"
            onClick={() => onChange(type)}
            className={`px-5 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px ${
              isActive
                ? 'border-[#7C2946] text-[#7C2946]'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
