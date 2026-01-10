import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { LogOut } from 'lucide-react';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getHomeLink = () => {
    if (!user) return '/';
    switch (user.role) {
      case 'student':
        return '/student';
      case 'instructor':
        return '/instructor/applications';
      case 'admin':
      case 'department':
        return '/admin';
      default:
        return '/';
    }
  };

  return (
    <nav className="bg-[#7C2946] shadow-md fixed top-0 left-0 right-0 z-50">
      <div className="px-6">
        <div className="flex justify-between items-center h-14">
          {/* Logo */}
          <Link to={getHomeLink()} className="flex items-center space-x-3">
            <img
              src="/logo-vector-IU-01.png"
              alt="IU Logo"
              className="h-9 w-auto bg-white rounded p-0.5"
            />
            <div className="flex flex-col">
              <span className="text-lg font-bold text-white">
                Thesis Management
              </span>
              <span className="text-xs text-white/70">
                International University
              </span>
            </div>
          </Link>

          {/* User section */}
          {user && (
            <div className="flex items-center space-x-4">
              <span className="text-sm text-white">{user.fullName}</span>
              <button
                onClick={handleLogout}
                className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                title="Logout"
              >
                <LogOut className="h-5 w-5" />
              </button>
            </div>
          )}

          {!user && (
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
