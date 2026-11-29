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

function parseRouteState(fullUrl: string) {
  const hashIdx = fullUrl.indexOf('#');
  const beforeHash = hashIdx >= 0 ? fullUrl.slice(0, hashIdx) : fullUrl;
  const rawHash = hashIdx >= 0 ? fullUrl.slice(hashIdx + 1) : '';

  const [rawPathname, rawSearch = ''] = beforeHash.split('?');
  const searchParams = new URLSearchParams(rawSearch);

  let hashPathname = '';
  let hashSearch = '';
  if (rawHash) {
    if (rawHash.startsWith('/')) {
      const [hp, hs = ''] = rawHash.split('?');
      hashPathname = hp;
      hashSearch = hs;
    } else if (rawHash.includes('?')) {
      const [hp, hs = ''] = rawHash.split('?');
      hashPathname = hp.startsWith('/') ? hp : `/${hp}`;
      hashSearch = hs;
    } else {
      hashSearch = rawHash;
    }
  }
  const hashParams = new URLSearchParams(hashSearch);

  const pathname =
    hashPathname && hashPathname !== '/' ? hashPathname : rawPathname || '/';

  const getParam = (key: string) =>
    (searchParams.get(key) ?? hashParams.get(key) ?? '').trim();

  const restaurantFromQuery = getParam('restaurant') || getParam('r');
  const restaurantFromPath = pathname.startsWith('/r/')
    ? decodeURIComponent(pathname.slice(3).split('/')[0] || '')
    : '';
  const customerRestaurantId = restaurantFromQuery || restaurantFromPath;
  const customerTable = getParam('table') || getParam('t');
  const planParam = (getParam('plan') || null) as PlanKey | null;

  return {
    pathname,
    customerRestaurantId,
    customerTable,
    planParam,
  };
}

function AppShell() {
  const [currentUrl, setCurrentUrl] = useState<string>(
    () => window.location.pathname + window.location.search + window.location.hash
  );
  const [ownerAuthenticated, setOwnerAuthenticated] = useState(false);
  const [loggedInRestaurant, setLoggedInRestaurant] = useState<Restaurant | null>(
    null
  );
  const [printData, setPrintData] = useState<PrintDocumentData | null>(null);

  useEffect(() => {
    const handleRouteChange = () => {
      setCurrentUrl(
        window.location.pathname + window.location.search + window.location.hash
      );
    };
    window.addEventListener('popstate', handleRouteChange);
    window.addEventListener('hashchange', handleRouteChange);
    return () => {
      window.removeEventListener('popstate', handleRouteChange);
      window.removeEventListener('hashchange', handleRouteChange);
    };
  }, []);

  const navigate = useCallback((nextPath: string) => {
    window.history.pushState({}, '', nextPath);
    setCurrentUrl(
      window.location.pathname + window.location.search + window.location.hash
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const {
    pathname,
    customerRestaurantId,
    customerTable,
    planParam,
  } = parseRouteState(currentUrl);
  const isCustomerRoute = Boolean(customerRestaurantId);

  const isRestaurantDashboardActive =
    !isCustomerRoute &&
    pathname === '/restaurant-login' &&
    Boolean(loggedInRestaurant);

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
          initialTable={customerTable}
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
            navigate('/owner-login');
          }}
          onNavigate={navigate}
        />
      );
    }

    if (pathname === '/restaurant-login') {
      return (
        <RestaurantPage
          restaurant={loggedInRestaurant}
          onLoginSuccess={(rest) => {
            setLoggedInRestaurant(rest);
          }}
          onLogout={() => {
            setLoggedInRestaurant(null);
            navigate('/restaurant-login');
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
