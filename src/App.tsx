import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { Analytics } from '@vercel/analytics/react';
import { SignIn } from './components/SignIn';
import { Navigation } from './components/Navigation';
import { ClosetPage } from './pages/ClosetPage';
import { EbayIntegrationPage } from './pages/EbayIntegrationPage';
import { DepopIntegrationPage } from './pages/DepopIntegrationPage';
import { PoshmarkIntegrationPage } from './pages/PoshmarkIntegrationPage';
import { ImportPage } from './pages/ImportPage';
import { ScanPage } from './pages/ScanPage';
import { EbayCallbackPage } from './pages/EbayCallbackPage';
import MarketplacesPage from './pages/MarketplacesPage';
import { ItemDetailPage } from './pages/ItemDetailPage';
import { ActivityPage } from './pages/ActivityPage';
import { SalesPage } from './pages/SalesPage';
import { DelistingWarningModal } from './components/DelistingWarningModal';
import { useAuthStore } from './store/useAuthStore';
import { useItemStore } from './store/useItemStore';

function App() {
  const { user, isLoading, initialize } = useAuthStore();
  const { items } = useItemStore();
  const [showDelistingWarning, setShowDelistingWarning] = useState(false);
  const [delistingConfirmed, setDelistingConfirmed] = useState(false);

  // Initialize auth on mount
  useEffect(() => {
    initialize();
  }, [initialize]);

  // Check for unconfirmed sold items when user logs in or items change
  useEffect(() => {
    if (user && items.length > 0 && !delistingConfirmed) {
      const unconfirmedSoldItems = items.filter(
        item => item.status === 'SOLD' && !item.delistedConfirmed
      );

      if (unconfirmedSoldItems.length > 0) {
        setShowDelistingWarning(true);
      }
    }
  }, [user, items, delistingConfirmed]);

  const handleDelistingConfirmed = () => {
    setDelistingConfirmed(true);
    setShowDelistingWarning(false);
  };

  // Show loading screen while checking auth
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-gray-100 text-xl font-medium">Loading...</div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-gray-950">
        <Toaster position="top-right" theme="dark" />
        <Analytics />

        {/* Delisting Warning Modal - Blocks app until confirmed */}
        {user && showDelistingWarning && (
          <DelistingWarningModal
            items={items}
            open={showDelistingWarning}
            onConfirmAll={handleDelistingConfirmed}
          />
        )}

        {user && <Navigation />}
        <Routes>
          <Route
            path="/"
            element={user ? <Navigate to="/closet" /> : <SignIn />}
          />
          <Route
            path="/closet"
            element={user ? <ClosetPage /> : <Navigate to="/" />}
          />
          <Route
            path="/ebay"
            element={user ? <EbayIntegrationPage /> : <Navigate to="/" />}
          />
          <Route
            path="/depop"
            element={user ? <DepopIntegrationPage /> : <Navigate to="/" />}
          />
          <Route
            path="/poshmark"
            element={user ? <PoshmarkIntegrationPage /> : <Navigate to="/" />}
          />
          <Route
            path="/marketplaces"
            element={user ? <MarketplacesPage /> : <Navigate to="/" />}
          />
          {/* Activity History - Protected Route */}
          <Route
            path="/activity"
            element={user ? <ActivityPage /> : <Navigate to="/" />}
          />
          {/* Sales Tracker - Protected Route */}
          <Route
            path="/sales"
            element={user ? <SalesPage /> : <Navigate to="/" />}
          />
          {/* Test route - NO AUTH REQUIRED */}
          <Route
            path="/ebay-test"
            element={<EbayIntegrationPage />}
          />
          {/* eBay OAuth Callback - NO AUTH (popup page) */}
          <Route
            path="/ebay-callback"
            element={<EbayCallbackPage />}
          />
          {/* Import Page - Protected Route */}
          <Route
            path="/import"
            element={user ? <ImportPage /> : <Navigate to="/" />}
          />
          {/* Scan Page - Protected Route */}
          <Route
            path="/scan"
            element={user ? <ScanPage /> : <Navigate to="/" />}
          />
          {/* Item Detail Page - Public Route (for QR code scanning) */}
          <Route
            path="/items/:id"
            element={<ItemDetailPage />}
          />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

export default App;
