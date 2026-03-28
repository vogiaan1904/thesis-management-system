import { ReactNode } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import Navbar from './Navbar';
import Sidebar from './Sidebar';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { user } = useAuth();

  return (
    <div className="h-screen overflow-hidden bg-gray-50 pt-14">
      <Navbar />
      <div className="flex h-full">
        {user && <Sidebar />}
        <main className={`flex-1 overflow-y-auto overflow-x-hidden ${user ? 'ml-56' : ''}`}>
          <div className="max-w-full px-6 py-6">
            {user ? (
              children
            ) : (
              <div className="text-center py-20">
                <h2 className="text-2xl font-semibold text-gray-700">
                  Please log in to access the system
                </h2>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
