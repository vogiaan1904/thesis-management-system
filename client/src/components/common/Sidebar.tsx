import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Calendar, FileText, BookOpen, BookTemplate, ClipboardList } from 'lucide-react';

export default function Sidebar() {
  const { user } = useAuth();
  const location = useLocation();

  const isActiveLink = (path: string) => {
    return location.pathname === path;
  };

  const getNavLinks = () => {
    if (!user) return [];

    switch (user.role) {
      case 'student':
        return [
          { path: '/student', label: 'My Applications', icon: FileText },
          { path: '/student/topics', label: 'Browse Topics', icon: BookOpen },
        ];
      case 'instructor':
        return [
          { path: '/instructor/applications', label: 'Applications', icon: ClipboardList },
          { path: '/instructor/topics', label: 'Topics', icon: BookOpen },
          { path: '/instructor/templates', label: 'Templates', icon: BookTemplate },
        ];
      case 'admin':
      case 'department':
        return [
          { path: '/admin', label: 'Registrations', icon: FileText },
          { path: '/admin/semesters', label: 'Semesters', icon: Calendar },
        ];
      default:
        return [];
    }
  };

  const navLinks = getNavLinks();

  if (!user || navLinks.length === 0) return null;

  return (
    <aside className="w-56 bg-white border-r border-gray-200 h-[calc(100vh-56px)] flex-shrink-0 fixed top-14 left-0 overflow-y-auto">
      <nav className="p-4 space-y-1">
        {navLinks.map((link) => {
          const Icon = link.icon;
          const isActive = isActiveLink(link.path);
          return (
            <Link
              key={link.path}
              to={link.path}
              className={`flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-[#7C2946]/10 text-[#7C2946]'
                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
              }`}
            >
              <Icon className={`h-5 w-5 ${isActive ? 'text-[#7C2946]' : 'text-gray-400'}`} />
              <span>{link.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
