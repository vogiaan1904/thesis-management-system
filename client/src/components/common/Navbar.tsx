import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { usePeriod } from '../../contexts/PeriodContext';
import { useNavbarInfo } from '../../contexts/NavbarInfoContext';
import { ChevronRight } from 'lucide-react';
import { getPageBreadcrumb } from '../../utils/navGroups';
import InfoBox from './InfoBox';
import NotificationBell from './NotificationBell';
import SemesterSelector from './SemesterSelector';

export default function Navbar() {
  const { user } = useAuth();
  const { isPeriodRoute } = usePeriod();
  const { info } = useNavbarInfo();
  const location = useLocation();

  const breadcrumb = user
    ? getPageBreadcrumb(location.pathname, user.role)
    : null;

  return (
    <nav className="bg-white border-b border-gray-200 flex-shrink-0 z-40">
      <div className={user ? 'pl-4 pr-6' : 'px-6'}>
        <div className="flex justify-between items-center h-14">
          {user ? (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                {breadcrumb?.group && (
                  <>
                    <span className="text-sm text-gray-400">{breadcrumb.group}</span>
                    <ChevronRight className="h-3.5 w-3.5 text-gray-300 flex-shrink-0" strokeWidth={1.5} />
                  </>
                )}
                {breadcrumb && (
                  <span className="text-sm text-gray-800 font-medium">{breadcrumb.label}</span>
                )}
              </div>
              {info && (
                <InfoBox title={info.title} variant="navbar">
                  {info.content}
                </InfoBox>
              )}
            </div>
          ) : (
            <Link to="/" className="flex items-center">
              <span className="text-lg font-bold text-[#631d38]">CSE Thesis</span>
            </Link>
          )}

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
              className="bg-[#631d38] text-white px-4 py-2 rounded-md hover:bg-[#7C2946] transition-colors font-medium"
            >
              Login
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}
