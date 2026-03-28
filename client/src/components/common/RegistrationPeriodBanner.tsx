import { useMemo } from 'react';
import { Calendar, Clock, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { usePeriod } from '../../contexts/PeriodContext';

interface RegistrationPeriodBannerProps {
  className?: string;
  /** Compact single-line mode for use inside filter bars */
  inline?: boolean;
}

export default function RegistrationPeriodBanner({ className = '', inline = false }: RegistrationPeriodBannerProps) {
  const { currentPeriod, isRegistrationOpen, loading } = usePeriod();

  const timeInfo = useMemo(() => {
    if (!currentPeriod) return null;

    const now = new Date();
    const start = currentPeriod.registrationStartDate
      ? new Date(currentPeriod.registrationStartDate)
      : null;
    const end = currentPeriod.registrationEndDate
      ? new Date(currentPeriod.registrationEndDate)
      : null;

    if (!start || !end) return null;

    // Calculate time remaining or time until start
    if (now < start) {
      const diff = start.getTime() - now.getTime();
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      return {
        status: 'upcoming',
        message: days > 0
          ? `Registration opens in ${days} day(s) and ${hours} hour(s)`
          : `Registration opens in ${hours} hour(s)`,
        shortMessage: days > 0 ? `Opens in ${days}d ${hours}h` : `Opens in ${hours}h`,
        startDate: start.toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }),
        endDate: end.toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }),
      };
    }

    if (now > end) {
      return {
        status: 'closed',
        message: 'Registration period has ended',
        shortMessage: 'Registration closed',
        endDate: end.toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric'
        }),
      };
    }

    // Registration is open
    const diff = end.getTime() - now.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

    return {
      status: 'open',
      message: days > 0
        ? `${days} day(s) and ${hours} hour(s) remaining`
        : hours > 0
        ? `${hours} hour(s) remaining`
        : 'Closing soon!',
      shortMessage: days > 0 ? `${days}d ${hours}h remaining` : hours > 0 ? `${hours}h remaining` : 'Closing soon!',
      endDate: end.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }),
    };
  }, [currentPeriod]);

  // ──────────────────────────────────
  // Inline mode: compact single-line
  // ──────────────────────────────────
  if (inline) {
    if (loading || !currentPeriod) return null;

    // Non-registration phase
    if (currentPeriod.status !== 'REGISTRATION') {
      const statusMessages: Record<string, { text: string; color: string; iconColor: string }> = {
        PLANNING: { text: 'Topics being prepared. Registration opens soon.', color: 'text-blue-700', iconColor: 'text-blue-500' },
        REVIEW: { text: 'Registration closed. Reviews in progress.', color: 'text-yellow-700', iconColor: 'text-yellow-500' },
        VERIFICATION: { text: 'Verification in progress.', color: 'text-purple-700', iconColor: 'text-purple-500' },
        EXECUTION: { text: 'Execution phase. Submit reports before deadlines.', color: 'text-indigo-700', iconColor: 'text-indigo-500' },
      };
      const msg = statusMessages[currentPeriod.status];
      if (!msg) return null;
      return (
        <div className={`flex items-center gap-1.5 ${className}`}>
          <Clock className={`h-3.5 w-3.5 ${msg.iconColor} flex-shrink-0`} strokeWidth={1.5} />
          <span className={`text-xs font-medium ${msg.color}`}>{msg.text}</span>
        </div>
      );
    }

    // Registration phase
    const icon = isRegistrationOpen
      ? <CheckCircle className="h-3.5 w-3.5 text-green-600 flex-shrink-0" strokeWidth={1.5} />
      : timeInfo?.status === 'upcoming'
      ? <Clock className="h-3.5 w-3.5 text-blue-600 flex-shrink-0" strokeWidth={1.5} />
      : <XCircle className="h-3.5 w-3.5 text-red-600 flex-shrink-0" strokeWidth={1.5} />;

    const label = isRegistrationOpen ? 'Open' : timeInfo?.status === 'upcoming' ? 'Upcoming' : 'Closed';
    const labelColor = isRegistrationOpen ? 'text-green-700' : timeInfo?.status === 'upcoming' ? 'text-blue-700' : 'text-red-700';
    const msgColor = isRegistrationOpen ? 'text-green-600' : timeInfo?.status === 'upcoming' ? 'text-blue-600' : 'text-red-600';

    return (
      <div className={`flex items-center gap-1.5 ${className}`}>
        {icon}
        <span className={`text-xs font-semibold ${labelColor}`}>{label}</span>
        {timeInfo && (
          <>
            <span className="text-gray-300">·</span>
            <span className={`text-xs ${msgColor}`}>{timeInfo.shortMessage}</span>
          </>
        )}
      </div>
    );
  }

  // ──────────────────────────────────
  // Full banner mode (default)
  // ──────────────────────────────────
  if (loading) {
    return (
      <div className={`bg-gray-100 rounded-lg px-4 py-3 animate-pulse ${className}`}>
        <div className="h-5 bg-gray-200 rounded w-1/3"></div>
      </div>
    );
  }

  if (!currentPeriod) {
    return (
      <div className={`bg-yellow-50 border border-yellow-200 rounded-lg px-4 py-3 ${className}`}>
        <div className="flex items-center space-x-3">
          <AlertCircle className="h-4 w-4 text-yellow-600 flex-shrink-0" strokeWidth={1.5} />
          <div>
            <p className="text-sm font-medium text-yellow-800">
              No active semester
            </p>
            <p className="text-xs text-yellow-600">
              Please check back later for registration information.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // If semester is not in REGISTRATION phase
  if (currentPeriod.status !== 'REGISTRATION') {
    const statusColors: Record<string, { bg: string; border: string; text: string; icon: string }> = {
      PLANNING: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-800', icon: 'text-blue-600' },
      REVIEW: { bg: 'bg-yellow-50', border: 'border-yellow-200', text: 'text-yellow-800', icon: 'text-yellow-600' },
      VERIFICATION: { bg: 'bg-purple-50', border: 'border-purple-200', text: 'text-purple-800', icon: 'text-purple-600' },
      EXECUTION: { bg: 'bg-indigo-50', border: 'border-indigo-200', text: 'text-indigo-800', icon: 'text-indigo-600' },
    };

    const colors = statusColors[currentPeriod.status] || statusColors.EXECUTION;

    return (
      <div className={`${colors.bg} border ${colors.border} rounded-lg px-4 py-3 ${className}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Clock className={`h-4 w-4 ${colors.icon} flex-shrink-0`} strokeWidth={1.5} />
            <div>
              <p className={`text-sm ${colors.text}`}>
                {currentPeriod.status === 'PLANNING' && 'Topics are being prepared. Registration will open soon.'}
                {currentPeriod.status === 'REVIEW' && 'Registration closed. Applications are being reviewed.'}
                {currentPeriod.status === 'VERIFICATION' && 'Verification in progress.'}
                {currentPeriod.status === 'EXECUTION' && 'Thesis execution in progress. Submit your reports before deadlines.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Registration period banner
  return (
    <div className={`rounded-lg px-4 py-3 ${
      isRegistrationOpen
        ? 'bg-green-50 border border-green-200'
        : timeInfo?.status === 'upcoming'
        ? 'bg-blue-50 border border-blue-200'
        : 'bg-red-50 border border-red-200'
    } ${className}`}>
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center space-x-3">
          {isRegistrationOpen ? (
            <CheckCircle className="h-4 w-4 text-green-600 flex-shrink-0" strokeWidth={1.5} />
          ) : timeInfo?.status === 'upcoming' ? (
            <Clock className="h-4 w-4 text-blue-600 flex-shrink-0" strokeWidth={1.5} />
          ) : (
            <XCircle className="h-4 w-4 text-red-600 flex-shrink-0" strokeWidth={1.5} />
          )}
          <div>
            <p className={`text-sm font-medium ${
              isRegistrationOpen ? 'text-green-800' :
              timeInfo?.status === 'upcoming' ? 'text-blue-800' : 'text-red-800'
            }`}>
              {isRegistrationOpen ? 'Registration Open' :
                timeInfo?.status === 'upcoming' ? 'Registration Upcoming' : 'Registration Closed'}
            </p>
            <p className={`text-xs ${
              isRegistrationOpen ? 'text-green-600' :
              timeInfo?.status === 'upcoming' ? 'text-blue-600' : 'text-red-600'
            }`}>
              {timeInfo?.message}
            </p>
          </div>
        </div>

        {timeInfo && (
          <div className="flex items-center space-x-2 text-xs text-gray-600">
            <Calendar className="h-4 w-4" strokeWidth={1.5} />
            {timeInfo.status === 'open' && (
              <span>Closes: {timeInfo.endDate}</span>
            )}
            {timeInfo.status === 'upcoming' && (
              <span>Opens: {timeInfo.startDate}</span>
            )}
            {timeInfo.status === 'closed' && (
              <span>Closed on: {timeInfo.endDate}</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
