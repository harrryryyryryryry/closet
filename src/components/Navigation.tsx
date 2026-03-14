import { Link, useLocation } from 'react-router-dom';
import { Home, ShoppingBag, LogOut, Camera, TrendingUp, Activity, DollarSign } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';

export const Navigation = () => {
  const location = useLocation();
  const { signOut, user } = useAuthStore();

  const navItems = [
    { path: '/closet', label: 'Inventory', icon: Home },
    { path: '/scan', label: 'Scan', icon: Camera },
    { path: '/sales', label: 'Sales', icon: DollarSign },
    { path: '/ebay', label: 'eBay', icon: ShoppingBag },
    { path: '/depop', label: 'Depop', icon: ShoppingBag },
    { path: '/poshmark', label: 'Poshmark', icon: ShoppingBag },
    { path: '/marketplaces', label: 'Offers', icon: TrendingUp },
    { path: '/activity', label: 'Activity', icon: Activity },
  ];

  const isActive = (path: string) => {
    // Exact match for all paths
    return location.pathname === path;
  };

  return (
    <nav className="sticky top-0 z-50 bg-gray-900/95 backdrop-blur-xl border-b border-gray-800">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/closet" className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center">
              <span className="text-xl">📦</span>
            </div>
            <span className="text-xl font-bold text-gray-100 hidden sm:block">
              Inventory Manager
            </span>
          </Link>

          {/* Nav Links */}
          <div className="flex items-center gap-1">
            {navItems.map(({ path, label, icon: Icon }) => (
              <Link
                key={path}
                to={path}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-all duration-200 ${
                  isActive(path)
                    ? 'bg-blue-600 text-white font-medium'
                    : 'text-gray-400 hover:text-gray-100 hover:bg-gray-800'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden lg:inline font-medium">{label}</span>
              </Link>
            ))}

            {/* User Menu */}
            {user && (
              <div className="flex items-center gap-2 ml-4 pl-4 border-l border-gray-800">
                <span className="text-gray-400 text-sm hidden md:inline truncate max-w-[150px]">
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="flex items-center gap-2 px-3 py-2 text-gray-400 hover:text-red-400 hover:bg-gray-800 rounded-lg transition-all duration-200"
                  title="Sign Out"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline font-medium">Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

