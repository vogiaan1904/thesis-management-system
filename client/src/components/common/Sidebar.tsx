import { useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { usePeriod, NON_PERIOD_ROUTES } from "../../contexts/PeriodContext";
import {
  User,
  Building2,
  GraduationCap,
  Briefcase,
  LogOut,
  PanelLeft,
} from "lucide-react";
import {
  parseStudentId,
  extractStudentIdFromEmail,
  getShortMajorName,
} from "../../utils/studentIdParser";
import { getNavGroups } from "../../utils/navGroups";

interface SidebarProps {
  isCollapsed: boolean;
  onToggle: () => void;
}

function Tooltip({ text }: { text: string }) {
  return (
    <div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 px-2 py-1 bg-gray-900 text-white text-xs rounded-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50 shadow-lg">
      {text}
    </div>
  );
}

export default function Sidebar({ isCollapsed, onToggle }: SidebarProps) {
  const { user, logout } = useAuth();
  const { currentPeriod } = usePeriod();
  const location = useLocation();

  const isActiveLink = (path: string) => location.pathname === path;

  const studentInfo = useMemo(() => {
    if (!user) return null;
    const studentId = user.userId || extractStudentIdFromEmail(user.email);
    return parseStudentId(studentId);
  }, [user]);

  const userDisplayInfo = useMemo(() => {
    if (!user) return null;
    return {
      name: user.fullName || "Unknown User",
      department: null,
      major: user.major || (studentInfo ? getShortMajorName(studentInfo) : null),
      program: user.program || studentInfo?.program || null,
    };
  }, [user, studentInfo]);

  const getHomeLink = () => {
    if (!user) return '/';
    switch (user.role) {
      case 'student': return '/student';
      case 'instructor': return '/instructor/applications';
      case 'admin': return '/admin';
      default: return '/';
    }
  };

  const navGroups = user ? getNavGroups(user.role) : [];
  const navLinks = navGroups.flatMap((g) => g.links);

  const buildLink = (path: string) => {
    const isNonPeriod = NON_PERIOD_ROUTES.some(
      (r) => path === r || path.startsWith(r + "/"),
    );
    if (!isNonPeriod && currentPeriod) {
      return `${path}?periodId=${currentPeriod.id}`;
    }
    return path;
  };

  if (!user || navLinks.length === 0) return null;

  return (
    <aside
      className={`${
        isCollapsed ? "w-14" : "w-56"
      } bg-[#631d38] h-screen flex-shrink-0 fixed top-0 left-0 flex flex-col overflow-hidden transition-[width] duration-300 ease-in-out z-40`}
    >
      {/* App name header */}
      <div
        className={`h-14 flex items-center flex-shrink-0 border-r border-white/20 ${
          isCollapsed
            ? "flex-col justify-center gap-1 px-2"
            : "justify-between pl-4 pr-3"
        }`}
      >
        {isCollapsed ? (
          <button
            onClick={onToggle}
            className="p-1.5 rounded-md text-white/80 hover:text-white hover:bg-white/10 transition-colors flex-shrink-0"
            aria-label="Expand sidebar"
          >
            <PanelLeft className="h-4 w-4" strokeWidth={1.5} />
          </button>
        ) : (
          <>
            <Link
              to={getHomeLink()}
              className="flex items-center gap-2.5 min-w-0 hover:opacity-90 transition-opacity"
            >
              <img
                src="/cse-logo.png"
                alt="CSE logo"
                className="h-8 w-8 rounded-full object-cover flex-shrink-0"
              />
              <div className="flex flex-col min-w-0 leading-tight">
                <span className="text-[11px] font-bold text-white  tracking-wider inline-block">
                  CSE Thesis
                </span>
                <span className="text-[11px] font-bold text-white/70  truncate inline-block">
                  Management System
                </span>
              </div>
            </Link>
            <button
              onClick={onToggle}
              className="p-1.5 rounded-md text-white/80 hover:text-white hover:bg-white/10 transition-colors flex-shrink-0"
              aria-label="Collapse sidebar"
            >
              <PanelLeft className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </>
        )}
      </div>

      {/* Navigation */}
      <nav className="p-2 space-y-3 flex-1 overflow-y-auto overflow-x-hidden">
        {navGroups.map((group, groupIdx) => (
          <div key={groupIdx}>
            {/* Group label — visible text when expanded, divider when collapsed */}
            {group.label && (
              <div
                className={`${isCollapsed ? "mx-2 my-1 border-t border-white/10" : "px-3 mb-1"}`}
              >
                <span
                  className={`text-xs font-semibold text-white/70 whitespace-nowrap transition-[opacity,max-width] duration-300 ${
                    isCollapsed
                      ? "max-w-0 opacity-0 overflow-hidden inline-block"
                      : "opacity-100"
                  }`}
                >
                  {group.label}
                </span>
              </div>
            )}

            <div className="space-y-0.5">
              {group.links.map((link) => {
                const Icon = link.icon;
                const isActive = isActiveLink(link.path);
                return (
                  <div key={link.path} className="relative group">
                    <Link
                      to={buildLink(link.path)}
                      className={`flex items-center py-2.5 rounded-lg text-sm transition-colors ${
                        isCollapsed ? "justify-center px-2" : "px-3 gap-2"
                      } ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "text-white/90 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 flex-shrink-0 ${
                          isActive ? "text-white" : "text-white/90"
                        }`}
                        strokeWidth={1.5}
                      />
                      <span
                        aria-hidden={isCollapsed}
                        className={`truncate whitespace-nowrap overflow-hidden transition-[max-width,opacity] duration-300 ${
                          isCollapsed
                            ? "max-w-0 opacity-0"
                            : "max-w-xs opacity-100"
                        }`}
                      >
                        {link.label}
                      </span>
                    </Link>
                    {isCollapsed && <Tooltip text={link.label} />}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User Info — bottom */}
      {userDisplayInfo && (
        <div
          className={`border-t border-white/20 ${isCollapsed ? "p-2" : "p-4"} transition-[padding] duration-300`}
        >
          {isCollapsed ? (
            /* Collapsed: avatar + logout icon with tooltips */
            <div className="flex flex-col items-center gap-2">
              <div className="relative group">
                <div className="h-8 w-8 rounded-full bg-white/20 flex items-center justify-center">
                  <User className="h-4 w-4 text-white" strokeWidth={1.5} />
                </div>
                <Tooltip text={`${userDisplayInfo.name} · ${user.userId}`} />
              </div>
              <div className="relative group">
                <button
                  onClick={logout}
                  className="p-1.5 text-white/60 bg-white/10 hover:bg-white/20 hover:text-white rounded-lg transition-colors"
                  aria-label="Logout"
                >
                  <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
                </button>
                <Tooltip text="Logout" />
              </div>
            </div>
          ) : (
            /* Expanded: full user card */
            <>
              <div className="flex items-center space-x-3 mb-3">
                <div className="h-10 w-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                  <User className="h-4 w-4 text-white" strokeWidth={1.5} />
                </div>
                <div className="flex-1 min-w-0">
                  <p
                    className="text-sm text-white line-clamp-2 leading-snug break-words"
                    title={userDisplayInfo.name}
                  >
                    {userDisplayInfo.name}
                  </p>
                  <p className="text-xs text-white/80 truncate">
                    {user.userId}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                {userDisplayInfo.department && (
                  <div className="flex items-center space-x-1.5 text-white/70">
                    <Building2
                      className="h-3 w-3 text-white/70 flex-shrink-0"
                      strokeWidth={1.5}
                    />
                    <span className="truncate">
                      {userDisplayInfo.department}
                    </span>
                  </div>
                )}
                {userDisplayInfo.major && (
                  <div className="flex items-center space-x-1.5 text-white/70">
                    <GraduationCap
                      className="h-3 w-3 text-white/70 flex-shrink-0"
                      strokeWidth={1.5}
                    />
                    <span className="truncate">{userDisplayInfo.major}</span>
                  </div>
                )}
                {userDisplayInfo.program && (
                  <div className="flex items-center space-x-1.5 text-white/70">
                    <Briefcase
                      className="h-3 w-3 text-white/70 flex-shrink-0"
                      strokeWidth={1.5}
                    />
                    <span className="truncate">{userDisplayInfo.program}</span>
                  </div>
                )}
              </div>

              <button
                onClick={logout}
                className="mt-3 flex items-center justify-center space-x-1.5 px-3 py-2 text-sm text-white bg-white/10 hover:bg-white/20 rounded-lg transition-colors w-full"
              >
                <LogOut
                  className="h-3.5 w-3.5 text-white/80"
                  strokeWidth={1.5}
                />
                <span>Logout</span>
              </button>
            </>
          )}
        </div>
      )}
    </aside>
  );
}
