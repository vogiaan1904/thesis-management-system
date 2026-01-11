import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Card, CardBody } from '../components/common/Card';
import Button from '../components/common/Button';
import { BookOpen, Users, AlertCircle } from 'lucide-react';
import { mockStudents, mockInstructors, mockAdmins } from '../services/mockData';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

export default function Login() {
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [oauthStatus, setOauthStatus] = useState<{ enabled: boolean; allowedDomain: string } | null>(null);

  const { login, switchUser } = useAuth();
  const navigate = useNavigate();

  // Check OAuth status on mount
  useEffect(() => {
    const checkOAuthStatus = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/auth/oauth/status`);
        if (response.ok) {
          const data = await response.json();
          setOauthStatus(data.microsoft);
        }
      } catch (e) {
        console.log('OAuth status check failed, OAuth not available');
      }
    };
    checkOAuthStatus();
  }, []);

  const handleMicrosoftLogin = () => {
    // For testing, use mock-oauth endpoint in development
    const isDev = import.meta.env.DEV;
    if (isDev && !oauthStatus?.enabled) {
      window.location.href = `${API_BASE_URL}/auth/mock-oauth`;
    } else {
      window.location.href = `${API_BASE_URL}/auth/microsoft`;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      console.log('Attempting login with userId:', userId);
      const success = await login(userId, password);
      console.log('Login success:', success);

      if (success) {
        // Get user from localStorage (set by authService)
        const userStr = localStorage.getItem('user');
        console.log('User from localStorage:', userStr);

        if (userStr) {
          const user = JSON.parse(userStr);
          // Redirect based on role (now normalized to lowercase)
          switch (user.role.toLowerCase()) {
            case 'student':
              console.log('Navigating to /student');
              navigate('/student');
              break;
            case 'instructor':
              console.log('Navigating to /instructor');
              navigate('/instructor');
              break;
            case 'admin':
            case 'department':
              navigate('/admin');
              break;
            default:
              console.log('Unknown role, navigating to /');
              navigate('/');
          }
        } else {
          console.error('No user in localStorage after successful login');
          setError('Login succeeded but user data not found');
        }
      } else {
        setError('Invalid user ID or password');
      }
    } catch (err) {
      console.error('Login error:', err);
      setError('Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (userId: string) => {
    switchUser(userId);
    const allUsers = [...mockStudents, ...mockInstructors, ...mockAdmins];
    const user = allUsers.find((u) => u.id === userId);
    if (user) {
      switch (user.role) {
        case 'student':
          navigate('/student');
          break;
        case 'instructor':
          navigate('/instructor');
          break;
        case 'admin':
          navigate('/admin');
          break;
      }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl">
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <BookOpen className="h-16 w-16 text-blue-600" />
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            Thesis Management System
          </h1>
          <p className="text-gray-600">
            Streamline your thesis registration and approval process
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <Card>
            <CardBody>
              <h2 className="text-2xl font-semibold text-gray-900 mb-6">
                Login
              </h2>

              {error && (
                <div className="mb-4 bg-red-50 border border-red-200 rounded-md p-3 flex items-center space-x-2">
                  <AlertCircle className="h-5 w-5 text-red-600" />
                  <p className="text-red-800 text-sm">{error}</p>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="userId"
                    className="block text-sm font-medium text-gray-700 mb-1"
                  >
                    User ID (Student ID or Employee ID)
                  </label>
                  <input
                    type="text"
                    id="userId"
                    value={userId}
                    onChange={(e) => setUserId(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    placeholder="2052001 or 003282"
                  />
                </div>

                <div>
                  <label
                    htmlFor="password"
                    className="block text-sm font-medium text-gray-700 mb-1"
                  >
                    Password
                  </label>
                  <input
                    type="password"
                    id="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    placeholder="Enter your password"
                  />
                </div>

                <Button type="submit" className="w-full" isLoading={loading}>
                  Sign In
                </Button>
              </form>

              {/* Microsoft OAuth Login */}
              {oauthStatus && (
                <>
                  <div className="relative my-6">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-gray-300"></div>
                    </div>
                    <div className="relative flex justify-center text-sm">
                      <span className="px-2 bg-white text-gray-500">Or continue with</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleMicrosoftLogin}
                    className="w-full flex items-center justify-center space-x-2 bg-white border border-gray-300 text-gray-700 py-2 px-4 rounded-md hover:bg-gray-50 transition-colors"
                  >
                    <svg className="w-5 h-5" viewBox="0 0 21 21">
                      <rect x="1" y="1" width="9" height="9" fill="#f25022" />
                      <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
                      <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
                      <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
                    </svg>
                    <span>Sign in with Microsoft</span>
                  </button>

                  <p className="text-xs text-gray-500 text-center mt-2">
                    Use your @{oauthStatus.allowedDomain} account
                  </p>
                </>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardBody>
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">
                Demo Quick Login
              </h2>
              <p className="text-sm text-gray-600 mb-6">
                For demonstration purposes, click any user below to quickly log
                in:
              </p>

              <div className="space-y-4">
                <div>
                  <h3 className="text-sm text-gray-700 mb-2 flex items-center space-x-1">
                    <Users className="h-4 w-4 text-blue-600" />
                    <span>Students</span>
                  </h3>
                  <div className="space-y-2">
                    {mockStudents.map((student) => (
                      <button
                        key={student.id}
                        onClick={() => handleQuickLogin(student.id)}
                        className="w-full text-left px-3 py-2 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors"
                      >
                        <p className="font-medium text-gray-900">
                          {student.fullName}
                        </p>
                        <p className="text-xs text-gray-600">
                          {student.email}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-sm text-gray-700 mb-2 flex items-center space-x-1">
                    <Users className="h-4 w-4 text-purple-600" />
                    <span>Instructors</span>
                  </h3>
                  <div className="space-y-2">
                    {mockInstructors.map((instructor) => (
                      <button
                        key={instructor.id}
                        onClick={() => handleQuickLogin(instructor.id)}
                        className="w-full text-left px-3 py-2 bg-purple-50 hover:bg-purple-100 rounded-md transition-colors"
                      >
                        <p className="font-medium text-gray-900">
                          {instructor.fullName}
                        </p>
                        <p className="text-xs text-gray-600">
                          {instructor.email}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-sm text-gray-700 mb-2 flex items-center space-x-1">
                    <Users className="h-4 w-4 text-green-600" />
                    <span>Administrators</span>
                  </h3>
                  <div className="space-y-2">
                    {mockAdmins.map((admin) => (
                      <button
                        key={admin.id}
                        onClick={() => handleQuickLogin(admin.id)}
                        className="w-full text-left px-3 py-2 bg-green-50 hover:bg-green-100 rounded-md transition-colors"
                      >
                        <p className="font-medium text-gray-900">
                          {admin.fullName}
                        </p>
                        <p className="text-xs text-gray-600">{admin.email}</p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
