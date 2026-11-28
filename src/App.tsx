import { useCallback, useEffect, useState } from 'react';
import { Header } from './components/Header';
import { PrintModal } from './components/PrintModal';
import {
  ErrorBoundary,
  ToastProvider,
  WhatsAppFloat,
} from './components/ToastProvider';
import { CustomerMenuPage } from './pages/CustomerMenuPage';
import { HomePage } from './pages/HomePage';
import { OwnerPage } from './pages/OwnerPage';
import { RegisterPage } from './pages/RegisterPage';
import { RestaurantPage } from './pages/RestaurantPage';
import {
  type PlanKey,
  type PrintDocumentData,
  type Restaurant,
} from './types';

function AppShell() {
  const [currentUrl, setCurrentUrl] = useState<string>(
    () => window.location.pathname + window.location.search
  );
  const [ownerAuthenticated, setOwnerAuthenticated] = useState(false);
  const [loggedInRestaurant, setLoggedInRestaurant] = useState<Restaurant | null>(
    null
  );
  const [ownerPreviewRestaurant, setOwnerPreviewRestaurant] =
    useState<Restaurant | null>(null);
  const [printData, setPrintData] = useState<PrintDocumentData | null>(null);

  useEffect(() => {
    const handlePop = () => {
      setCurrentUrl(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    window.history.pushState({}, '', nextPath);
    setCurrentUrl(nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const [pathname, searchString = ''] = currentUrl.split('?');
  const searchParams = new URLSearchParams(searchString);
  const planParam = searchParams.get('plan') as PlanKey | null;
  const rQueryParam = searchParams.get('r')?.trim() || '';

  const customerRestaurantId = pathname.startsWith('/r/')
    ? decodeURIComponent(pathname.slice(3).split('/')[0] || '')
    : rQueryParam;
  const isCustomerRoute = Boolean(customerRestaurantId);

  const activeRestaurantSession = ownerPreviewRestaurant ?? loggedInRestaurant;
  const isRestaurantDashboardActive =
    !isCustomerRoute &&
    pathname === '/restaurant-login' &&
    Boolean(activeRestaurantSession);

  const isOwnerDashboardActive =
    !isCustomerRoute &&
    pathname === '/owner-login' &&
    ownerAuthenticated;

  // Public header & platform WhatsApp button ONLY appear on public pages
  const showPublicChrome =
    !isCustomerRoute && !isRestaurantDashboardActive && !isOwnerDashboardActive;

  const renderPage = () => {
    if (isCustomerRoute && customerRestaurantId) {
      return (
        <CustomerMenuPage
          restaurantId={customerRestaurantId}
          onPrint={setPrintData}
        />
      );
    }

    if (pathname === '/' || pathname === '') {
      return <HomePage onNavigate={navigate} />;
    }

    if (pathname === '/register') {
      const validPlan: PlanKey =
        planParam === 'free_14' ||
        planParam === 'month_1' ||
        planParam === 'months_4' ||
        planParam === 'year_1'
          ? planParam
          : 'free_14';
      return <RegisterPage initialPlan={validPlan} onNavigate={navigate} />;
    }

    if (pathname === '/owner-login') {
      return (
        <OwnerPage
          isAuthenticated={ownerAuthenticated}
          onAuthSuccess={() => setOwnerAuthenticated(true)}
          onLogout={() => {
            setOwnerAuthenticated(false);
            setOwnerPreviewRestaurant(null);
            navigate('/owner-login');
          }}
          onNavigate={navigate}
          onEnterRestaurant={(rest) => {
            setOwnerPreviewRestaurant(rest);
            navigate('/restaurant-login');
          }}
        />
      );
    }

    if (pathname === '/restaurant-login') {
      return (
        <RestaurantPage
          restaurant={activeRestaurantSession}
          isOwnerPreview={Boolean(ownerPreviewRestaurant)}
          onLoginSuccess={(rest) => {
            setOwnerPreviewRestaurant(null);
            setLoggedInRestaurant(rest);
          }}
          onLogout={() => {
            setOwnerPreviewRestaurant(null);
            setLoggedInRestaurant(null);
            navigate('/restaurant-login');
          }}
          onBackToOwner={() => {
            setOwnerPreviewRestaurant(null);
            navigate('/owner-login');
          }}
          onNavigate={navigate}
          onPrint={setPrintData}
        />
      );
    }

    return <HomePage onNavigate={navigate} />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9]">
      {showPublicChrome && (
        <Header currentPath={pathname} onNavigate={navigate} />
      )}
      <div className="flex-1">{renderPage()}</div>
      {showPublicChrome && <WhatsAppFloat />}
      <PrintModal data={printData} onClose={() => setPrintData(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AppShell />
      </ToastProvider>
    </ErrorBoundary>
  );
}
