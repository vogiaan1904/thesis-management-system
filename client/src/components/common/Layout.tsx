import { ReactNode, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import Navbar from './Navbar';
import Sidebar from './Sidebar';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { user } = useAuth();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  return (
    <div className="h-screen overflow-hidden bg-gray-50 flex">
      {user && (
        <Sidebar
          isCollapsed={isSidebarCollapsed}
          onToggle={() => setIsSidebarCollapsed((c) => !c)}
        />
      )}
      <div
        className={`flex-1 flex flex-col overflow-hidden transition-[margin-left] duration-300 ease-in-out ${
          user ? (isSidebarCollapsed ? 'ml-14' : 'ml-56') : ''
        }`}
      >
        <Navbar />
        <main className="flex-1 overflow-y-auto overflow-x-hidden">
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
