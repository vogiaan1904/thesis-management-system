import { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Calendar, Check, AlertCircle } from 'lucide-react';
import { usePeriod, getPeriodStatusColor, getPeriodStatusLabel } from '../../contexts/PeriodContext';
import { Semester } from '../../types';

interface SemesterSelectorProps {
  showAll?: boolean;
  registrationOnly?: boolean;
  onChange?: (semester: Semester) => void;
  className?: string;
  variant?: 'light' | 'navbar';
  dropdownAlign?: 'left' | 'right';
}

function getPeriodStatusDot(status: string): string {
  switch (status) {
    case 'PLANNING': return 'bg-blue-500';
    case 'REGISTRATION': return 'bg-green-500';
    case 'REVIEW': return 'bg-yellow-500';
    case 'VERIFICATION': return 'bg-purple-500';
    case 'EXECUTION': return 'bg-indigo-500';
    case 'ARCHIVED': return 'bg-gray-400';
    default: return 'bg-gray-400';
  }
}

export default function SemesterSelector({
  showAll = true,
  registrationOnly = false,
  onChange,
  className = '',
  variant = 'light',
  dropdownAlign = 'left',
}: SemesterSelectorProps) {
  const {
    currentPeriod,
    availablePeriods,
    activePeriods,
    setCurrentPeriod,
    loading,
    error,
  } = usePeriod();
  
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  let semesters = showAll ? availablePeriods : activePeriods;
  
  if (registrationOnly) {
    semesters = semesters.filter(s => s.status === 'REGISTRATION');
  }

  const statusPriority: Record<string, number> = {
    'PLANNING': 1,
    'REGISTRATION': 2,
    'REVIEW': 3,
    'VERIFICATION': 4,
    'EXECUTION': 5,
  };
  
  semesters = [...semesters].sort((a, b) => {
    if (a.isCurrent && !b.isCurrent) return -1;
    if (!a.isCurrent && b.isCurrent) return 1;
    const statusDiff = (statusPriority[a.status] || 99) - (statusPriority[b.status] || 99);
    if (statusDiff !== 0) return statusDiff;
    return b.code.localeCompare(a.code);
  });

  const { activeSemesters, otherSemesters } = useMemo(() => {
    const active = semesters.filter(s => s.isCurrent);
    const others = semesters.filter(s => !s.isCurrent);
    return { activeSemesters: active, otherSemesters: others };
  }, [semesters]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (semester: Semester) => {
    setCurrentPeriod(semester);
    onChange?.(semester);
    setIsOpen(false);
  };

  const isNavbar = variant === 'navbar';

  if (loading) {
    return (
      <div className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg ${
        isNavbar ? 'bg-white/90' : 'bg-gray-100'
      } ${className}`}>
        <div className={`animate-spin rounded-full h-4 w-4 border-b-2 ${
          isNavbar ? 'border-[#7C2946]' : 'border-gray-600'
        }`}></div>
        <span className={`text-sm ${isNavbar ? 'text-[#7C2946]/70' : 'text-gray-600'}`}>Loading...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg ${
        isNavbar ? 'bg-red-50 text-red-700' : 'bg-red-50 text-red-700'
      } ${className}`}>
        <AlertCircle className="h-4 w-4" strokeWidth={1.5} />
        <span className="text-sm">Failed to load periods</span>
      </div>
    );
  }

  if (semesters.length === 0) {
    const message = registrationOnly
      ? 'No periods open for registration'
      : 'No periods available';
    return (
      <div className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg ${
        isNavbar ? 'bg-white/90 text-[#7C2946]/70' : 'bg-yellow-50 text-yellow-700'
      } ${className}`}>
        <Calendar className="h-4 w-4" strokeWidth={1.5} />
        <span className="text-sm">{message}</span>
      </div>
    );
  }

  const renderSemesterItem = (semester: Semester) => {
    const isSelected = currentPeriod?.id === semester.id;

    return (
      <button
        key={semester.id}
        onClick={() => handleSelect(semester)}
        className={`w-full px-3 py-2 text-left rounded-md transition-colors ${
          isSelected ? 'bg-[#7C2946]/5' : 'hover:bg-gray-50'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className={`text-sm font-medium truncate ${
              isSelected ? 'text-[#7C2946]' : 'text-gray-900'
            }`}>
              {semester.code}
            </span>
            {semester.isCurrent && (
              <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${getPeriodStatusDot(semester.status)}`} />
            )}
          </div>
          {isSelected && (
            <Check className="h-3.5 w-3.5 text-[#7C2946] flex-shrink-0" strokeWidth={2} />
          )}
        </div>
        <p className="text-xs text-gray-400 mt-0.5">
          {semester.name} · {semester.academicYear} · {getPeriodStatusLabel(semester.status)}
        </p>
      </button>
    );
  };

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center space-x-2 px-3 py-1.5 text-sm rounded-lg transition-colors ${
          isNavbar
            ? 'bg-white border border-gray-200 hover:border-gray-300 hover:bg-gray-50'
            : 'bg-white border border-gray-300 hover:bg-gray-50'
        }`}
      >
        <Calendar className={`h-4 w-4 ${isNavbar ? 'text-[#7C2946]/60' : 'text-gray-500'}`} strokeWidth={1.5} />
        <span className={`font-medium ${isNavbar ? 'text-[#7C2946]' : 'text-gray-900'}`}>
          {currentPeriod?.code || 'Select Period'}
        </span>
        {currentPeriod && (
          <span
            className={`px-2 py-0.5 text-xs rounded-full font-medium ${getPeriodStatusColor(currentPeriod.status)}`}
          >
            {getPeriodStatusLabel(currentPeriod.status)}
          </span>
        )}
        <ChevronDown
          className={`h-4 w-4 transition-transform ${
            isNavbar ? 'text-[#7C2946]/50' : 'text-gray-500'
          } ${isOpen ? 'rotate-180' : ''}`}
          strokeWidth={1.5}
        />
      </button>

      {isOpen && (
        <div className={`absolute top-full mt-2 w-64 bg-white rounded-lg shadow-lg z-50 border border-gray-200 overflow-hidden ${
          dropdownAlign === 'right' ? 'right-0' : 'left-0'
        }`}>
          {/* Header */}
          <div className="px-3 py-2 border-b border-gray-100">
            <p className="text-xs font-medium text-gray-400">Periods</p>
          </div>

          {/* List */}
          <div className="max-h-72 overflow-y-auto p-1">
            {activeSemesters.map(renderSemesterItem)}

            {activeSemesters.length > 0 && otherSemesters.length > 0 && (
              <div className="my-1 mx-2 border-t border-gray-100" />
            )}

            {otherSemesters.map(renderSemesterItem)}
          </div>
        </div>
      )}
    </div>
  );
}

