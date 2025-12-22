import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Calendar, Check, AlertCircle } from 'lucide-react';
import { useSemester, getSemesterStatusColor, getSemesterStatusLabel } from '../../contexts/SemesterContext';
import { Semester } from '../../types';

interface SemesterSelectorProps {
  showAll?: boolean;
  onChange?: (semester: Semester) => void;
  className?: string;
}

export default function SemesterSelector({
  showAll = false,
  onChange,
  className = '',
}: SemesterSelectorProps) {
  const {
    currentSemester,
    availableSemesters,
    activeSemesters,
    setCurrentSemester,
    loading,
    error,
  } = useSemester();
  
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const semesters = showAll ? availableSemesters : activeSemesters;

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
    setCurrentSemester(semester);
    onChange?.(semester);
    setIsOpen(false);
  };

  if (loading) {
    return (
      <div className={`flex items-center space-x-2 px-4 py-2 bg-gray-100 rounded-lg ${className}`}>
        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-600"></div>
        <span className="text-sm text-gray-600">Loading...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`flex items-center space-x-2 px-4 py-2 bg-red-50 text-red-700 rounded-lg ${className}`}>
        <AlertCircle className="h-4 w-4" />
        <span className="text-sm">Failed to load semesters</span>
      </div>
    );
  }

  if (semesters.length === 0) {
    return (
      <div className={`flex items-center space-x-2 px-4 py-2 bg-yellow-50 text-yellow-700 rounded-lg ${className}`}>
        <Calendar className="h-4 w-4" />
        <span className="text-sm">No semesters available</span>
      </div>
    );
  }

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center space-x-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors shadow-sm"
      >
        <Calendar className="h-4 w-4 text-gray-500" />
        <span className="font-medium text-gray-900">
          {currentSemester?.code || 'Select Semester'}
        </span>
        {currentSemester && (
          <span
            className={`px-2 py-0.5 text-xs rounded-full font-medium ${getSemesterStatusColor(
              currentSemester.status
            )}`}
          >
            {getSemesterStatusLabel(currentSemester.status)}
          </span>
        )}
        <ChevronDown
          className={`h-4 w-4 text-gray-500 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-2 w-80 bg-white rounded-lg shadow-lg border border-gray-200 py-2 z-50 max-h-96 overflow-y-auto">
          {semesters.map((semester) => (
            <button
              key={semester.id}
              onClick={() => handleSelect(semester)}
              className={`w-full px-4 py-3 text-left hover:bg-gray-50 flex items-center justify-between transition-colors ${
                currentSemester?.id === semester.id ? 'bg-gray-50' : ''
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center space-x-2">
                  <span className="font-semibold text-gray-900">{semester.code}</span>
                  {semester.isActive && (
                    <span className="px-1.5 py-0.5 text-xs bg-[#7C2946] text-white rounded">
                      Active
                    </span>
                  )}
                </div>
                <div className="text-sm text-gray-500 truncate">{semester.name}</div>
                <div className="text-xs text-gray-400">{semester.academicYear}</div>
              </div>
              <div className="flex items-center space-x-2 ml-2">
                <span
                  className={`px-2 py-0.5 text-xs rounded-full font-medium ${getSemesterStatusColor(
                    semester.status
                  )}`}
                >
                  {getSemesterStatusLabel(semester.status)}
                </span>
                {currentSemester?.id === semester.id && (
                  <Check className="h-4 w-4 text-green-600 flex-shrink-0" />
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

