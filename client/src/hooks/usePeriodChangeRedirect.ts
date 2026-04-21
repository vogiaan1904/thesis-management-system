import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePeriod } from '../contexts/PeriodContext';

/**
 * Redirects to a target path when the active period changes.
 * Skips the initial mount — only fires on subsequent period switches.
 * Use on detail pages that show period-specific data (thesis detail, pre-thesis detail, etc.)
 */
export function usePeriodChangeRedirect(redirectTo: string) {
  const { currentPeriod } = usePeriod();
  const navigate = useNavigate();
  const initialPeriodRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const periodId = currentPeriod?.id ?? null;

    // First render: just record the initial period
    if (initialPeriodRef.current === undefined) {
      initialPeriodRef.current = periodId;
      return;
    }

    // Period changed — redirect
    if (periodId !== initialPeriodRef.current) {
      navigate(redirectTo, { replace: true });
    }
  }, [currentPeriod?.id, navigate, redirectTo]);
}
