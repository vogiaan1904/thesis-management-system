import {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  ReactNode,
  useCallback,
  useRef,
} from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { Period, PeriodStatus } from "../types";

// Routes where the period selector is hidden and periodId is not in the URL
export const NON_PERIOD_ROUTES = [
  "/admin/semesters",
  "/admin/domains",
];

// API base URL - use VITE_API_BASE_URL to match api.ts
const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api";

interface PeriodContextType {
  currentPeriod: Period | null;
  availablePeriods: Period[];
  activePeriods: Period[];
  setCurrentPeriod: (period: Period | null) => void;
  isRegistrationOpen: boolean;
  canApply: boolean;
  canReview: boolean;
  canVerify: boolean;
  loading: boolean;
  error: string | null;
  refreshPeriods: () => Promise<void>;
  isPeriodRoute: boolean;
}

const PeriodContext = createContext<PeriodContextType | null>(null);

async function fetchWithAuth(url: string) {
  const token = localStorage.getItem("auth_token");
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  return response.json();
}

export function PeriodProvider({ children }: { children: ReactNode }) {
  const [currentPeriod, setCurrentPeriodState] = useState<Period | null>(null);
  const [availablePeriods, setAvailablePeriods] = useState<Period[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Track if user has manually selected a period
  const userSelectedPeriodRef = useRef<string | null>(null);

  // Ref to always have the latest currentPeriod.id without adding it as an effect dep
  const currentPeriodIdRef = useRef<string | undefined>(undefined);

  // URL sync
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const isPeriodRoute = useMemo(
    () =>
      !NON_PERIOD_ROUTES.some(
        (r) =>
          location.pathname === r || location.pathname.startsWith(r + "/"),
      ),
    [location.pathname],
  );

  const fetchPeriods = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const token = localStorage.getItem("auth_token");
      if (!token) {
        setLoading(false);
        return;
      }

      // Optimized: Only fetch all periods once, derive active from the response
      // This reduces API calls from 2 to 1
      // Use limit=0 to get ALL periods (no pagination) for context/dropdowns
      const response = await fetchWithAuth(`${API_BASE}/periods?limit=0`).catch(
        () => ({ data: [] }),
      );

      // Handle both paginated response { data: [...] } and legacy array response
      const periodsList = Array.isArray(response)
        ? response
        : response.data || [];
      setAvailablePeriods(periodsList);

      // Find active period from the list (where isCurrent = true)
      const activePeriod = periodsList.find((s: Period) => s.isCurrent) || null;

      // Determine which period to show (priority order):
      // 1. periodId from URL (shared link / bookmark)
      // 2. User's manual selection (if still exists)
      // 3. Active period from server
      // 4. Fallback: most recent non-completed period

      const urlPeriodId = new URLSearchParams(window.location.search).get(
        "periodId",
      );
      const urlPeriod = urlPeriodId
        ? periodsList.find((s: Period) => s.id === urlPeriodId)
        : null;

      const userSelectedId = userSelectedPeriodRef.current;
      const userSelectedStillExists = userSelectedId
        ? periodsList.find((s: Period) => s.id === userSelectedId)
        : null;

      if (urlPeriod) {
        // URL has a valid periodId — use it
        setCurrentPeriodState(urlPeriod);
        userSelectedPeriodRef.current = urlPeriod.id;
      } else if (userSelectedStillExists) {
        // Keep user's manual selection
        setCurrentPeriodState(userSelectedStillExists);
      } else if (activePeriod) {
        // Use the active period derived from list
        setCurrentPeriodState(activePeriod);
        userSelectedPeriodRef.current = null; // Reset manual selection
      } else if (periodsList.length > 0) {
        // Fallback: find most recent non-archived, non-execution period
        const nonTerminal = periodsList.find(
          (s: Period) => s.status !== "EXECUTION" && s.status !== "ARCHIVED",
        );
        const fallbackPeriod = nonTerminal || periodsList[0];
        setCurrentPeriodState(fallbackPeriod);
        userSelectedPeriodRef.current = null;
      } else {
        // No periods at all
        setCurrentPeriodState(null);
        userSelectedPeriodRef.current = null;
      }
    } catch (err) {
      console.error("Failed to fetch periods:", err);
      setError("Failed to load periods");
    } finally {
      setLoading(false);
    }
  }, []); // No dependencies - this function is stable

  // Initial fetch on mount
  useEffect(() => {
    fetchPeriods();
  }, [fetchPeriods]);

  // Listen for authentication changes and refetch periods
  useEffect(() => {
    const handleAuthChange = () => {
      const token = localStorage.getItem("auth_token");
      if (token) {
        // User just logged in, refetch periods
        fetchPeriods();
      } else {
        // User logged out, clear periods
        setAvailablePeriods([]);
        setCurrentPeriodState(null);
        userSelectedPeriodRef.current = null;
      }
    };

    // Listen for custom auth events
    window.addEventListener("auth-login", handleAuthChange);
    window.addEventListener("auth-logout", handleAuthChange);

    return () => {
      window.removeEventListener("auth-login", handleAuthChange);
      window.removeEventListener("auth-logout", handleAuthChange);
    };
  }, [fetchPeriods]);

  const setCurrentPeriod = useCallback(
    (period: Period | null) => {
      setCurrentPeriodState(period);
      // Track that user manually selected this period
      userSelectedPeriodRef.current = period?.id || null;
    },
    [],
  );

  // Sync context → URL: write periodId to URL on period-scoped routes
  useEffect(() => {
    if (!isPeriodRoute || !currentPeriod) return;
    const urlPeriodId = searchParams.get("periodId");
    if (urlPeriodId !== currentPeriod.id) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("periodId", currentPeriod.id);
          return next;
        },
        { replace: true },
      );
    }
  }, [currentPeriod?.id, isPeriodRoute, searchParams, setSearchParams]);

  // Keep ref in sync with latest currentPeriod.id (runs during render, before effects)
  currentPeriodIdRef.current = currentPeriod?.id;

  // Sync URL → context: when periodId changes externally (browser back/forward, shared link)
  // NOTE: currentPeriod?.id is intentionally NOT in deps — we use currentPeriodIdRef so this
  // effect only fires when the URL actually changes, not when the context was just updated.
  // Including currentPeriod?.id would cause the effect to fire while searchParams is still
  // stale (old id), reverting the user's selection back to the previous period.
  useEffect(() => {
    if (!isPeriodRoute || availablePeriods.length === 0) return;
    const urlPeriodId = searchParams.get("periodId");
    if (urlPeriodId && urlPeriodId !== currentPeriodIdRef.current) {
      const period = availablePeriods.find((p) => p.id === urlPeriodId);
      if (period) {
        setCurrentPeriodState(period);
        userSelectedPeriodRef.current = period.id;
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, availablePeriods, isPeriodRoute]);

  // Clean up: remove periodId from URL on non-period routes
  useEffect(() => {
    if (!isPeriodRoute && searchParams.has("periodId")) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete("periodId");
          return next;
        },
        { replace: true },
      );
    }
  }, [isPeriodRoute, searchParams, setSearchParams]);

  const activePeriods = useMemo(
    () => availablePeriods.filter((s) => s.status !== "ARCHIVED"), // Exclude archived periods
    [availablePeriods],
  );

  const isRegistrationOpen = useMemo(() => {
    if (!currentPeriod) return false;
    if (currentPeriod.status !== "REGISTRATION") return false;

    const now = new Date();
    const start = currentPeriod.registrationStartDate
      ? new Date(currentPeriod.registrationStartDate)
      : null;
    const end = currentPeriod.registrationEndDate
      ? new Date(currentPeriod.registrationEndDate)
      : null;

    if (start && now < start) return false;
    if (end && now > end) return false;

    return true;
  }, [currentPeriod]);

  const canApply = isRegistrationOpen;

  const canReview = useMemo(() => {
    if (!currentPeriod) return false;
    return (
      currentPeriod.status === "REGISTRATION" ||
      currentPeriod.status === "REVIEW"
    );
  }, [currentPeriod]);

  const canVerify = useMemo(() => {
    if (!currentPeriod) return false;
    return currentPeriod.status === "VERIFICATION";
  }, [currentPeriod]);

  const value = useMemo(
    () => ({
      currentPeriod,
      availablePeriods,
      activePeriods,
      setCurrentPeriod,
      isRegistrationOpen,
      canApply,
      canReview,
      canVerify,
      loading,
      error,
      refreshPeriods: fetchPeriods,
      isPeriodRoute,
    }),
    [
      currentPeriod,
      availablePeriods,
      activePeriods,
      setCurrentPeriod,
      isRegistrationOpen,
      canApply,
      canReview,
      canVerify,
      loading,
      error,
      fetchPeriods,
      isPeriodRoute,
    ],
  );

  return (
    <PeriodContext.Provider value={value}>{children}</PeriodContext.Provider>
  );
}

export function usePeriod() {
  const context = useContext(PeriodContext);
  if (!context) {
    throw new Error("usePeriod must be used within PeriodProvider");
  }
  return context;
}

// Helper function to get period status color
export function getPeriodStatusColor(status: PeriodStatus): string {
  switch (status) {
    case "PLANNING":
      return "bg-blue-100 text-blue-800";
    case "REGISTRATION":
      return "bg-green-100 text-green-800";
    case "REVIEW":
      return "bg-yellow-100 text-yellow-800";
    case "VERIFICATION":
      return "bg-purple-100 text-purple-800";
    case "EXECUTION":
      return "bg-indigo-100 text-indigo-800";
    case "ARCHIVED":
      return "bg-gray-100 text-gray-800";
    default:
      return "bg-gray-100 text-gray-800";
  }
}

// Small status-dot color for the neutral period badge (DESIGN_STYLE.md §4)
export function getPeriodStatusDot(status: PeriodStatus): string {
  switch (status) {
    case "PLANNING":
      return "bg-blue-500";
    case "REGISTRATION":
      return "bg-green-500";
    case "REVIEW":
      return "bg-yellow-500";
    case "VERIFICATION":
      return "bg-purple-500";
    case "EXECUTION":
      return "bg-indigo-500";
    case "ARCHIVED":
      return "bg-gray-400";
    default:
      return "bg-gray-400";
  }
}

// Helper function to get period status label
export function getPeriodStatusLabel(status: PeriodStatus): string {
  switch (status) {
    case "PLANNING":
      return "Planning";
    case "REGISTRATION":
      return "Open";
    case "REVIEW":
      return "Review";
    case "VERIFICATION":
      return "Verification";
    case "EXECUTION":
      return "Execution";
    case "ARCHIVED":
      return "Archived";
    default:
      return status;
  }
}

// Helper function to get period status description for banner
export function getPeriodStatusDescription(status: PeriodStatus): string {
  switch (status) {
    case "PLANNING":
      return "Instructors can create topics for the upcoming period";
    case "REGISTRATION":
      return "Students can browse topics and submit applications";
    case "REVIEW":
      return "Registration closed - Instructors need to complete application reviews";
    case "VERIFICATION":
      return "Reviews completed - Department needs to verify student credits";
    case "EXECUTION":
      return "Verification completed - Students are working on thesis Phase 1 and Phase 2";
    case "ARCHIVED":
      return "Period completed - All theses finished";
    default:
      return "";
  }
}
