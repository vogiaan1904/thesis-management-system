import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import Button from '../components/common/Button';
import { AlertCircle } from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

interface AuthStatus {
  passwordAuthEnabled: boolean;
  microsoft: {
    enabled: boolean;
    studentDomain: string;
    instructorDomain: string;
  };
}

// Optimistic defaults: assume both methods are available until the server tells us
// otherwise. Once the request resolves the UI re-renders with the real flags.
const DEFAULT_STATUS: AuthStatus = {
  passwordAuthEnabled: true,
  microsoft: { enabled: false, studentDomain: '', instructorDomain: '' },
};

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [authStatus, setAuthStatus] = useState<AuthStatus>(DEFAULT_STATUS);

  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const checkAuthStatus = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/auth/oauth/status`);
        if (response.ok) {
          const data: AuthStatus = await response.json();
          setAuthStatus(data);
        }
      } catch {
        // Network error — keep optimistic defaults.
      }
    };
    checkAuthStatus();
  }, []);

  const isDev = import.meta.env.DEV;
  const showPasswordForm = authStatus.passwordAuthEnabled;
  // Show the Microsoft button when prod OAuth is on, or in dev so the mock-oauth fallback works.
  const showMicrosoftButton = authStatus.microsoft.enabled || isDev;

  const handleMicrosoftLogin = () => {
    if (isDev && !authStatus.microsoft.enabled) {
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
      console.log('Attempting login with email:', email);
      const success = await login(email, password);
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
        setError('Invalid email or password');
      }
    } catch (err) {
      console.error('Login error:', err);
      setError('Login failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-start justify-center px-4 pb-8 pt-[18vh]">
      <div className="w-full max-w-md">
        {/* Login Card */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          {/* Maroon header — mirrors the in-app navbar color */}
          <div className="bg-[#7C2946] px-8 py-7">
            <div className="flex items-center gap-4">
              <div className="flex-shrink-0 h-14 w-14 bg-white rounded-full flex items-center justify-center shadow-sm">
                <img src="/cse-logo.png" alt="CSE Logo" className="h-12 w-12" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-white leading-snug">
                  CSE Thesis Management System
                </h1>
                <p className="text-xs text-white/70 mt-0.5">
                  School of Computer Science and Engineering — HCMIU
                </p>
              </div>
            </div>
          </div>

          {/* Card body */}
          <div className="px-8 py-7">
            {error && (
              <div className="mb-6 bg-red-50 border border-red-200 rounded-md p-3 flex items-start space-x-2">
                <AlertCircle
                  className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5"
                  strokeWidth={1.5}
                />
                <p className="text-red-800 text-sm">{error}</p>
              </div>
            )}

            {showPasswordForm && (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label
                    htmlFor="email"
                    className="block text-sm font-medium text-gray-700 mb-2"
                  >
                    Email
                  </label>
                  <input
                    type="email"
                    id="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-md text-sm"
                    placeholder="Your university email"
                  />
                </div>

                <div>
                  <label
                    htmlFor="password"
                    className="block text-sm font-medium text-gray-700 mb-2"
                  >
                    Password
                  </label>
                  <input
                    type="password"
                    id="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-md text-sm"
                    placeholder="Enter your password"
                  />
                </div>

                <Button type="submit" className="w-full mt-6" isLoading={loading}>
                  Sign In
                </Button>
              </form>
            )}

            {showMicrosoftButton && (
              <>
                {showPasswordForm && (
                  <div className="relative my-6">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-gray-300"></div>
                    </div>
                    <div className="relative flex justify-center text-xs">
                      <span className="px-3 bg-white text-gray-500">
                        Or continue with
                      </span>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleMicrosoftLogin}
                  className="w-full flex items-center justify-center space-x-2 bg-gray-100 text-gray-700 text-sm font-normal py-2.5 px-4 rounded-md hover:bg-gray-200 transition-colors"
                >
                  <svg className="w-5 h-5" viewBox="0 0 21 21">
                    <rect x="1" y="1" width="9" height="9" fill="#f25022" />
                    <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
                    <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
                    <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
                  </svg>
                  <span>Sign in with Microsoft</span>
                </button>

                {authStatus.microsoft.studentDomain &&
                  authStatus.microsoft.instructorDomain && (
                    <p className="text-xs text-gray-500 text-center mt-3">
                      Use your @{authStatus.microsoft.studentDomain} or @
                      {authStatus.microsoft.instructorDomain} account
                    </p>
                  )}
              </>
            )}

            {!showPasswordForm && !showMicrosoftButton && (
              <p className="text-sm text-gray-600 text-center py-6">
                No login methods are currently available. Please contact the
                administrator.
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-xs text-gray-500 mt-6">
          Need help? Contact CSE administration
        </p>
      </div>

      {/* Copyright — pinned to viewport bottom */}
      <p className="fixed bottom-4 left-0 right-0 text-center text-xs text-gray-400">
        © {new Date().getFullYear()} Copyright Vo Gia An
      </p>
    </div>
  );
}
