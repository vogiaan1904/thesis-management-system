import { createContext, useContext, useState, useEffect, useMemo, ReactNode, useCallback, useRef } from 'react';
import { Semester, SemesterStatus } from '../types';

// API base URL - use VITE_API_BASE_URL to match api.ts
const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

interface SemesterContextType {
  currentSemester: Semester | null;
  availableSemesters: Semester[];
  activeSemesters: Semester[];
  setCurrentSemester: (semester: Semester | null) => void;
  isRegistrationOpen: boolean;
  canApply: boolean;
  canReview: boolean;
  canVerify: boolean;
  loading: boolean;
  error: string | null;
  refreshSemesters: () => Promise<void>;
}

const SemesterContext = createContext<SemesterContextType | null>(null);

async function fetchWithAuth(url: string) {
  const token = localStorage.getItem('auth_token');
  const response = await fetch(url, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  return response.json();
}

export function SemesterProvider({ children }: { children: ReactNode }) {
  const [currentSemester, setCurrentSemesterState] = useState<Semester | null>(null);
  const [availableSemesters, setAvailableSemesters] = useState<Semester[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Track if user has manually selected a semester
  const userSelectedSemesterRef = useRef<string | null>(null);

  const fetchSemesters = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      const token = localStorage.getItem('auth_token');
      if (!token) {
        setLoading(false);
        return;
      }

      // Optimized: Only fetch all semesters once, derive active from the response
      // This reduces API calls from 2 to 1
      // Use limit=0 to get ALL semesters (no pagination) for context/dropdowns
      const response = await fetchWithAuth(`${API_BASE}/semesters?limit=0`).catch(() => ({ data: [] }));

      // Handle both paginated response { data: [...] } and legacy array response
      const semestersList = Array.isArray(response) ? response : (response.data || []);
      setAvailableSemesters(semestersList);

      // Find active semester from the list (where isCurrent = true)
      const activeSemester = semestersList.find((s: Semester) => s.isCurrent) || null;

      // Determine which semester to show:
      // 1. If user manually selected a semester, keep that selection (if it still exists)
      // 2. Otherwise, use the active semester from server
      // 3. Fallback: use the most recent non-completed semester
      
      const userSelectedId = userSelectedSemesterRef.current;
      const userSelectedStillExists = userSelectedId 
        ? semestersList.find((s: Semester) => s.id === userSelectedId)
        : null;

      if (userSelectedStillExists) {
        // Keep user's manual selection
        setCurrentSemesterState(userSelectedStillExists);
      } else if (activeSemester) {
        // Use the active semester derived from list
        setCurrentSemesterState(activeSemester);
        userSelectedSemesterRef.current = null; // Reset manual selection
      } else if (semestersList.length > 0) {
        // Fallback: find most recent non-archived, non-execution semester
        const nonTerminal = semestersList.find((s: Semester) => s.status !== 'EXECUTION' && s.status !== 'ARCHIVED');
        const fallbackSemester = nonTerminal || semestersList[0];
        setCurrentSemesterState(fallbackSemester);
        userSelectedSemesterRef.current = null;
      } else {
        // No semesters at all
        setCurrentSemesterState(null);
        userSelectedSemesterRef.current = null;
      }
    } catch (err) {
      console.error('Failed to fetch semesters:', err);
      setError('Failed to load semesters');
    } finally {
      setLoading(false);
    }
  }, []); // No dependencies - this function is stable

  // Initial fetch on mount
  useEffect(() => {
    fetchSemesters();
  }, [fetchSemesters]);

  // Listen for authentication changes and refetch semesters
  useEffect(() => {
    const handleAuthChange = () => {
      const token = localStorage.getItem('auth_token');
      if (token) {
        // User just logged in, refetch semesters
        fetchSemesters();
      } else {
        // User logged out, clear semesters
        setAvailableSemesters([]);
        setCurrentSemesterState(null);
        userSelectedSemesterRef.current = null;
      }
    };

    // Listen for custom auth events
    window.addEventListener('auth-login', handleAuthChange);
    window.addEventListener('auth-logout', handleAuthChange);

    return () => {
      window.removeEventListener('auth-login', handleAuthChange);
      window.removeEventListener('auth-logout', handleAuthChange);
    };
  }, [fetchSemesters]);

  const setCurrentSemester = useCallback((semester: Semester | null) => {
    setCurrentSemesterState(semester);
    // Track that user manually selected this semester
    userSelectedSemesterRef.current = semester?.id || null;
  }, []);

  const activeSemesters = useMemo(
    () => availableSemesters.filter((s) => s.status !== 'ARCHIVED'), // Exclude archived semesters
    [availableSemesters]
  );

  const isRegistrationOpen = useMemo(() => {
    if (!currentSemester) return false;
    if (currentSemester.status !== 'REGISTRATION') return false;

    const now = new Date();
    const start = currentSemester.registrationStartDate
      ? new Date(currentSemester.registrationStartDate)
      : null;
    const end = currentSemester.registrationEndDate
      ? new Date(currentSemester.registrationEndDate)
      : null;

    if (start && now < start) return false;
    if (end && now > end) return false;

    return true;
  }, [currentSemester]);

  const canApply = isRegistrationOpen;
  
  const canReview = useMemo(() => {
    if (!currentSemester) return false;
    return currentSemester.status === 'REGISTRATION' || currentSemester.status === 'REVIEW';
  }, [currentSemester]);

  const canVerify = useMemo(() => {
    if (!currentSemester) return false;
    return currentSemester.status === 'VERIFICATION';
  }, [currentSemester]);

  const value = useMemo(() => ({
    currentSemester,
    availableSemesters,
    activeSemesters,
    setCurrentSemester,
    isRegistrationOpen,
    canApply,
    canReview,
    canVerify,
    loading,
    error,
    refreshSemesters: fetchSemesters,
  }), [
    currentSemester,
    availableSemesters,
    activeSemesters,
    setCurrentSemester,
    isRegistrationOpen,
    canApply,
    canReview,
    canVerify,
    loading,
    error,
    fetchSemesters,
  ]);

  return (
    <SemesterContext.Provider value={value}>
      {children}
    </SemesterContext.Provider>
  );
}

export function useSemester() {
  const context = useContext(SemesterContext);
  if (!context) {
    throw new Error('useSemester must be used within SemesterProvider');
  }
  return context;
}

// Helper function to get semester status color
export function getSemesterStatusColor(status: SemesterStatus): string {
  switch (status) {
    case 'PLANNING':
      return 'bg-blue-100 text-blue-800';
    case 'REGISTRATION':
      return 'bg-green-100 text-green-800';
    case 'REVIEW':
      return 'bg-yellow-100 text-yellow-800';
    case 'VERIFICATION':
      return 'bg-purple-100 text-purple-800';
    case 'EXECUTION':
      return 'bg-indigo-100 text-indigo-800';
    case 'ARCHIVED':
      return 'bg-gray-100 text-gray-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
}

// Helper function to get semester status label
export function getSemesterStatusLabel(status: SemesterStatus): string {
  switch (status) {
    case 'PLANNING':
      return 'Planning';
    case 'REGISTRATION':
      return 'Registration Open';
    case 'REVIEW':
      return 'Review';
    case 'VERIFICATION':
      return 'Verification';
    case 'EXECUTION':
      return 'Thesis Execution';
    case 'ARCHIVED':
      return 'Archived';
    default:
      return status;
  }
}

// Helper function to get semester status description for banner
export function getSemesterStatusDescription(status: SemesterStatus): string {
  switch (status) {
    case 'PLANNING':
      return 'Instructors can create topics for the upcoming semester';
    case 'REGISTRATION':
      return 'Students can browse topics and submit applications';
    case 'REVIEW':
      return 'Registration closed - Instructors need to complete application reviews';
    case 'VERIFICATION':
      return 'Reviews completed - Department needs to verify student credits';
    case 'EXECUTION':
      return 'Verification completed - Students are working on thesis Phase 1 and Phase 2';
    case 'ARCHIVED':
      return 'Semester completed - All theses finished';
    default:
      return '';
  }
}

