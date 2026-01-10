import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Loader2, AlertCircle } from 'lucide-react';

export default function AuthCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setUserFromOAuth } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = searchParams.get('token');
    const userParam = searchParams.get('user');
    const errorParam = searchParams.get('error');

    if (errorParam) {
      setError(errorParam);
      return;
    }

    if (token && userParam) {
      try {
        const user = JSON.parse(userParam);
        setUserFromOAuth(token, user);

        // Redirect based on role
        switch (user.role.toLowerCase()) {
          case 'student':
            navigate('/student', { replace: true });
            break;
          case 'instructor':
            navigate('/instructor', { replace: true });
            break;
          case 'admin':
          case 'department':
            navigate('/admin', { replace: true });
            break;
          default:
            navigate('/', { replace: true });
        }
      } catch (e) {
        setError('Failed to process authentication response');
      }
    } else {
      setError('Invalid authentication response');
    }
  }, [searchParams, navigate, setUserFromOAuth]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="bg-white p-8 rounded-lg shadow-md max-w-md w-full">
          <div className="flex items-center space-x-3 text-red-600 mb-4">
            <AlertCircle className="h-6 w-6" />
            <h2 className="text-xl font-semibold">Authentication Failed</h2>
          </div>
          <p className="text-gray-600 mb-4">{error}</p>
          <button
            onClick={() => navigate('/login')}
            className="w-full bg-[#7C2946] text-white py-2 px-4 rounded-md hover:bg-[#6a2239] transition-colors"
          >
            Back to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#7C2946] mx-auto mb-4" />
        <p className="text-gray-600">Completing sign in...</p>
      </div>
    </div>
  );
}
