import { useMemo } from 'react';
import { Calendar, Clock, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { useSemester, getSemesterStatusLabel } from '../../contexts/SemesterContext';

interface RegistrationPeriodBannerProps {
  className?: string;
}

export default function RegistrationPeriodBanner({ className = '' }: RegistrationPeriodBannerProps) {
  const { currentSemester, isRegistrationOpen, loading } = useSemester();

  const timeInfo = useMemo(() => {
    if (!currentSemester) return null;

    const now = new Date();
    const start = currentSemester.registrationStartDate
      ? new Date(currentSemester.registrationStartDate)
      : null;
    const end = currentSemester.registrationEndDate
      ? new Date(currentSemester.registrationEndDate)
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
      endDate: end.toLocaleDateString('en-US', { 
        weekday: 'short', 
        month: 'short', 
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }),
    };
  }, [currentSemester]);

  if (loading) {
    return (
      <div className={`bg-gray-100 rounded-lg px-4 py-3 animate-pulse ${className}`}>
        <div className="h-5 bg-gray-200 rounded w-1/3"></div>
      </div>
    );
  }

  if (!currentSemester) {
    return (
      <div className={`bg-yellow-50 border border-yellow-200 rounded-lg px-4 py-3 ${className}`}>
        <div className="flex items-center space-x-3">
          <AlertCircle className="h-5 w-5 text-yellow-600 flex-shrink-0" />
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
  if (currentSemester.status !== 'REGISTRATION') {
    const statusColors: Record<string, { bg: string; border: string; text: string; icon: string }> = {
      PLANNING: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-800', icon: 'text-blue-600' },
      REVIEW: { bg: 'bg-yellow-50', border: 'border-yellow-200', text: 'text-yellow-800', icon: 'text-yellow-600' },
      VERIFICATION: { bg: 'bg-purple-50', border: 'border-purple-200', text: 'text-purple-800', icon: 'text-purple-600' },
      COMPLETED: { bg: 'bg-gray-50', border: 'border-gray-200', text: 'text-gray-800', icon: 'text-gray-600' },
    };

    const colors = statusColors[currentSemester.status] || statusColors.COMPLETED;

    return (
      <div className={`${colors.bg} border ${colors.border} rounded-lg px-4 py-3 ${className}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Clock className={`h-5 w-5 ${colors.icon} flex-shrink-0`} />
            <div>
              <p className={`text-sm font-medium ${colors.text}`}>
                {currentSemester.code} - {getSemesterStatusLabel(currentSemester.status)}
              </p>
              <p className={`text-xs ${colors.text} opacity-75`}>
                {currentSemester.status === 'PLANNING' && 'Topics are being prepared. Registration will open soon.'}
                {currentSemester.status === 'REVIEW' && 'Registration closed. Applications are being reviewed.'}
                {currentSemester.status === 'VERIFICATION' && 'Verification in progress.'}
                {currentSemester.status === 'COMPLETED' && 'This semester has been completed.'}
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
            <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0" />
          ) : timeInfo?.status === 'upcoming' ? (
            <Clock className="h-5 w-5 text-blue-600 flex-shrink-0" />
          ) : (
            <XCircle className="h-5 w-5 text-red-600 flex-shrink-0" />
          )}
          <div>
            <p className={`text-sm font-medium ${
              isRegistrationOpen ? 'text-green-800' : 
              timeInfo?.status === 'upcoming' ? 'text-blue-800' : 'text-red-800'
            }`}>
              {currentSemester.code} - {isRegistrationOpen ? 'Registration Open' : 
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
            <Calendar className="h-4 w-4" />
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

