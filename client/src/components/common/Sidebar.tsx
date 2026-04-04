import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { usePeriod, NON_PERIOD_ROUTES } from "../../contexts/PeriodContext";
import {
  Calendar,
  BookOpen,
  BookTemplate,
  ClipboardList,
  User,
  Building2,
  GraduationCap,
  Briefcase,
  LogOut,
  FileText,
  FileEdit,
  AlertTriangle,
  Users,
  Calculator,
  Database,
  Search,
  BookCheck,
  Globe,
  UserCheck,
  Award,
  FileStack,
  PenLine,
  UserPlus,
  Shield,
} from "lucide-react";
import {
  parseStudentId,
  extractStudentIdFromEmail,
  getShortMajorName,
} from "../../utils/studentIdParser";
import { useMemo } from "react";

export default function Sidebar() {
  const { user, logout } = useAuth();
  const { currentPeriod } = usePeriod();
  const location = useLocation();

  const isActiveLink = (path: string) => {
    return location.pathname === path;
  };

  // Parse student ID to get department/major/program info
  const studentInfo = useMemo(() => {
    if (!user) return null;
    // Try to extract student ID from userId or email
    const studentId = user.userId || extractStudentIdFromEmail(user.email);
    return parseStudentId(studentId);
  }, [user]);

  // Get user display info - prefer parsed info, fallback to user object
  const userDisplayInfo = useMemo(() => {
    if (!user) return null;

    return {
      name: user.fullName || "Unknown User",
      department: null,
      major:
        user.major || (studentInfo ? getShortMajorName(studentInfo) : null),
      program: user.program || studentInfo?.program || null,
    };
  }, [user, studentInfo]);

  const getNavLinks = () => {
    if (!user) return [];

    switch (user.role) {
      case "student":
        return [
          { path: "/student/topics", label: "Pre-Thesis Topics", icon: Search },
          { path: "/student", label: "Pre-Thesis Applications", icon: FileText },
          { path: "/student/my-pre-thesis", label: "My Pre-Thesis", icon: GraduationCap },
          { path: "/student/my-thesis", label: "My Thesis", icon: FileEdit },
        ];
      case "instructor":
        return [
          {
            path: "/instructor/applications",
            label: "Pre-Thesis Applications",
            icon: ClipboardList,
          },
          {
            path: "/instructor/pre-thesis-students",
            label: "Student Pre-Theses",
            icon: FileText,
          },
          {
            path: "/instructor/student-theses",
            label: "Student Theses",
            icon: Users,
          },
          {
            path: "/instructor/grading",
            label: "Grading",
            icon: PenLine,
          },
          {
            path: "/instructor/topics",
            label: "My Semester Topics",
            icon: BookOpen,
          },
          {
            path: "/instructor/templates",
            label: "My Topic Templates",
            icon: BookTemplate,
          },
          {
            path: "/instructor/profile",
            label: "My Profile",
            icon: User,
          },
        ];
      case "admin":
        return [
          { path: "/admin", label: "Pre-Thesis Applications", icon: ClipboardList },
          { path: "/admin/thesis-enrollments", label: "Thesis Enrollments", icon: BookCheck },
          { path: "/admin/thesis-management", label: "Thesis Management", icon: FileStack },
          { path: "/admin/semesters", label: "Periods", icon: Calendar },
          {
            path: "/admin/batch-requirements",
            label: "Batch Credit Requirements",
            icon: Calculator,
          },
          {
            path: "/admin/course-enrollments",
            label: "Course Enrollments",
            icon: Database,
          },
          {
            path: "/admin/verification-discrepancies",
            label: "Discrepancies",
            icon: AlertTriangle,
          },
          {
            path: "/admin/domains",
            label: "Research Domains",
            icon: Globe,
          },
          {
            path: "/admin/instructors",
            label: "Instructor Directory",
            icon: UserCheck,
          },
          {
            path: "/admin/grade-summary",
            label: "Grade Summary",
            icon: Award,
          },
          {
            path: "/admin/reviewer-assignment",
            label: "Reviewer Assignment",
            icon: UserPlus,
          },
          {
            path: "/admin/defense-councils",
            label: "Defense Councils",
            icon: Shield,
          },
        ];
      default:
        return [];
    }
  };

  const navLinks = getNavLinks();

  // Build link with periodId for period-scoped routes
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
    <aside className="w-56 bg-white border-r border-gray-200 h-[calc(100vh-56px)] flex-shrink-0 fixed top-14 left-0 flex flex-col">
      {/* Navigation Links */}
      <nav className="p-4 space-y-1 flex-1 overflow-y-auto">
        {navLinks.map((link) => {
          const Icon = link.icon;
          const isActive = isActiveLink(link.path);
          return (
            <Link
              key={link.path}
              to={buildLink(link.path)}
              className={`flex items-center space-x-2 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                isActive
                  ? "bg-[#7C2946]/10 text-[#7C2946]"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
              }`}
            >
              <Icon
                className={`h-4 w-4 flex-shrink-0 ${isActive ? "text-[#7C2946]" : "text-gray-500"}`}
                strokeWidth={1.5}
              />
              <span className="truncate">{link.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* User Info Section - Bottom */}
      {userDisplayInfo && (
        <div className="border-t border-gray-200 p-4">
          {/* User name and avatar */}
          <div className="flex items-center space-x-3 mb-3">
            <div className="h-10 w-10 rounded-full bg-[#7C2946]/10 flex items-center justify-center flex-shrink-0">
              <User className="h-4 w-4 text-[#7C2946]" strokeWidth={1.5} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-gray-900 truncate">
                {userDisplayInfo.name}
              </p>
              <p className="text-xs text-gray-500 truncate">{user.userId}</p>
            </div>
          </div>

          {/* Department/Major/Program info */}
          <div className="space-y-1.5 text-xs">
            {userDisplayInfo.department && (
              <div className="flex items-center space-x-1.5 text-gray-600">
                <Building2
                  className="h-3 w-3 text-gray-500 flex-shrink-0"
                  strokeWidth={1.5}
                />
                <span className="truncate">{userDisplayInfo.department}</span>
              </div>
            )}
            {userDisplayInfo.major && (
              <div className="flex items-center space-x-1.5 text-gray-600">
                <GraduationCap
                  className="h-3 w-3 text-gray-500 flex-shrink-0"
                  strokeWidth={1.5}
                />
                <span className="truncate">{userDisplayInfo.major}</span>
              </div>
            )}
            {userDisplayInfo.program && (
              <div className="flex items-center space-x-1.5 text-gray-600">
                <Briefcase
                  className="h-3 w-3 text-gray-500 flex-shrink-0"
                  strokeWidth={1.5}
                />
                <span className="truncate">{userDisplayInfo.program}</span>
              </div>
            )}
          </div>

          {/* Logout button */}
          <button
            onClick={logout}
            className="mt-3 flex items-center justify-center space-x-1.5 px-3 py-2 text-sm text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors w-full"
          >
            <LogOut className="h-3.5 w-3.5 text-gray-600" strokeWidth={1.5} />
            <span>Logout</span>
          </button>
        </div>
      )}
    </aside>
  );
}
