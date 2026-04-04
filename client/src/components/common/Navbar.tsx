import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import NotificationBell from './NotificationBell';
import SemesterSelector from './SemesterSelector';

export default function Navbar() {
  const { user } = useAuth();
  const { isPeriodRoute } = usePeriod();

  const getHomeLink = () => {
    if (!user) return '/';
    switch (user.role) {
      case 'student':
        return '/student';
      case 'instructor':
        return '/instructor/applications';
      case 'admin':
        return '/admin';
      default:
        return '/';
    }
  };

  return (
    <nav className="bg-[#7C2946] shadow-md fixed top-0 left-0 right-0 z-50">
      <div className="px-8">
        <div className="flex justify-between items-center h-14">
          {/* Logo */}
          <Link to={getHomeLink()} className="flex items-center space-x-3">
            <img
              src="/cse-logo.png"
              alt="CSE Logo"
              className="h-9 w-auto bg-white rounded p-0.5"
            />
            <div className="flex flex-col">
              <span className="text-lg font-bold text-white">
                CSE Thesis Management
              </span>
              <span className="text-xs text-white/70">
                School of CSE - HCMIU
              </span>
            </div>
          </Link>

          {/* Right side */}
          {user ? (
            <div className="flex items-center space-x-3">
              {isPeriodRoute && (
                <SemesterSelector variant="navbar" dropdownAlign="right" />
              )}
              <NotificationBell />
            </div>
          ) : (
            <Link
              to="/login"
              className="bg-white text-[#7C2946] px-4 py-2 rounded-md hover:bg-gray-100 transition-colors font-medium"
            >
              Login
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}
