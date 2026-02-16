import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Calendar, Check, AlertCircle } from 'lucide-react';
import { usePeriod, getPeriodStatusColor, getPeriodStatusLabel } from '../../contexts/PeriodContext';
import { Semester } from '../../types';

interface SemesterSelectorProps {
  /**
   * If true, shows ALL semesters including those in EXECUTION phase.
   * If false, only shows non-execution semesters.
   * Default: true (show all for viewing historical data)
   */
  showAll?: boolean;
  /**
   * If true, only shows semesters with REGISTRATION status (for students applying)
   */
  registrationOnly?: boolean;
  onChange?: (semester: Semester) => void;
  className?: string;
  /** Visual variant: 'light' for page-level, 'navbar' for dark navbar background */
  variant?: 'light' | 'navbar';
  /** Dropdown alignment: 'left' (default) or 'right' for navbar placement */
  dropdownAlign?: 'left' | 'right';
}

export default function SemesterSelector({
  showAll = true, // Changed default to true - users should see all semesters to view history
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

  // Determine which semesters to show based on props
  let semesters = showAll ? availablePeriods : activePeriods;
  
  // Further filter if only registration semesters are requested
  if (registrationOnly) {
    semesters = semesters.filter(s => s.status === 'REGISTRATION');
  }

  // Sort semesters: active first, then by status priority, then by code (newest first)
  const statusPriority: Record<string, number> = {
    'PLANNING': 1,
    'REGISTRATION': 2,
    'REVIEW': 3,
    'VERIFICATION': 4,
    'EXECUTION': 5,
  };
  
  semesters = [...semesters].sort((a, b) => {
    // Active semester always first
    if (a.isCurrent && !b.isCurrent) return -1;
    if (!a.isCurrent && b.isCurrent) return 1;
    // Then by status priority
    const statusDiff = (statusPriority[a.status] || 99) - (statusPriority[b.status] || 99);
    if (statusDiff !== 0) return statusDiff;
    // Then by code descending (newer semesters have higher codes like HK252 > HK251)
    return b.code.localeCompare(a.code);
  });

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
        isNavbar ? 'bg-white/10' : 'bg-gray-100'
      } ${className}`}>
        <div className={`animate-spin rounded-full h-4 w-4 border-b-2 ${
          isNavbar ? 'border-white/70' : 'border-gray-600'
        }`}></div>
        <span className={`text-sm ${isNavbar ? 'text-white/70' : 'text-gray-600'}`}>Loading...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg ${
        isNavbar ? 'bg-red-500/20 text-red-200' : 'bg-red-50 text-red-700'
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
        isNavbar ? 'bg-white/10 text-white/70' : 'bg-yellow-50 text-yellow-700'
      } ${className}`}>
        <Calendar className="h-4 w-4" strokeWidth={1.5} />
        <span className="text-sm">{message}</span>
      </div>
    );
  }

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center space-x-2 px-3 py-1.5 text-sm rounded-lg transition-colors ${
          isNavbar
            ? 'bg-white/10 hover:bg-white/20 text-white'
            : 'bg-white border border-gray-300 hover:bg-gray-50'
        }`}
      >
        <Calendar className={`h-4 w-4 ${isNavbar ? 'text-white/70' : 'text-gray-500'}`} strokeWidth={1.5} />
        <span className={`font-medium ${isNavbar ? 'text-white' : 'text-gray-900'}`}>
          {currentPeriod?.code || 'Select Period'}
        </span>
        {currentPeriod && (
          <span
            className={`px-2 py-0.5 text-xs rounded-full font-medium ${
              isNavbar
                ? 'bg-white/20 text-white'
                : getPeriodStatusColor(currentPeriod.status)
            }`}
          >
            {getPeriodStatusLabel(currentPeriod.status)}
          </span>
        )}
        <ChevronDown
          className={`h-4 w-4 transition-transform ${
            isNavbar ? 'text-white/70' : 'text-gray-500'
          } ${isOpen ? 'rotate-180' : ''}`}
          strokeWidth={1.5}
        />
      </button>

      {isOpen && (
        <div className={`absolute top-full mt-2 w-96 bg-white rounded-lg shadow-lg py-2 z-50 max-h-96 overflow-y-auto border border-gray-200 ${
          dropdownAlign === 'right' ? 'right-0' : 'left-0'
        }`}>
          {semesters.map((semester) => (
            <button
              key={semester.id}
              onClick={() => handleSelect(semester)}
              className={`w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors ${
                currentPeriod?.id === semester.id ? 'bg-gray-50' : ''
              }`}
            >
              <div className="flex items-center">
                {/* Left: Semester info - fixed width */}
                <div className="w-44 flex-shrink-0">
                  <div className="flex items-center space-x-2">
                    <span className="font-semibold text-gray-900">{semester.code}</span>
                    {semester.isCurrent && (
                      <span className="px-1.5 py-0.5 text-xs bg-[#7C2946] text-white rounded">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-gray-500 truncate">{semester.name}</div>
                  <div className="text-xs text-gray-400">{semester.academicYear}</div>
                </div>

                {/* Right: Status badge - fixed width, right aligned */}
                <div className="flex-1 flex items-center justify-end space-x-3">
                  <span
                    className={`px-2.5 py-1 text-xs rounded-full font-medium w-28 text-center ${getPeriodStatusColor(
                      semester.status
                    )}`}
                  >
                    {getPeriodStatusLabel(semester.status)}
                  </span>

                  {/* Checkmark - always reserve space */}
                  <div className="w-5 flex-shrink-0">
                    {currentPeriod?.id === semester.id && (
                      <Check className="h-4 w-4 text-green-600" strokeWidth={1.5} />
                    )}
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

