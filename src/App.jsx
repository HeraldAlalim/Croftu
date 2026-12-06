import './App.css';
import { Suspense } from 'react';
import { HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import lazyWithRetry from './utils/lazyWithRetry';
import { AuthProvider } from './context/AuthContext';
import { ShopSettingsProvider } from './context/ShopSettingsContext';
import { OperationsProvider } from './context/OperationsContext';
import { ReviewsProvider } from './context/ReviewsContext';
import { ChatProvider } from './context/ChatContext';
import { useAuth } from './context/AuthContext';
import DashboardShell from './components/DashboardShell';
import ErrorBoundary from './components/ErrorBoundary';
import PilotFeatureUnavailable from './components/PilotFeatureUnavailable';
import PinProtectedWrapper from './components/PinProtectedWrapper';
import AgeGateModal from './components/AgeGateModal';
import CookieConsentBanner from './components/CookieConsentBanner';
import PrivacyPolicyModal from './components/PrivacyPolicyModal';

const ChatHub = lazyWithRetry(() => import('./components/ChatHub'));
const Food = lazyWithRetry(() => import('./food/Food'));
const Home = lazyWithRetry(() => import('./home/Home'));
const Connect = lazyWithRetry(() => import('./connect/Connect'));
const Services = lazyWithRetry(() => import('./services/Services'));
const Product = lazyWithRetry(() => import('./product/Product'));
const Auth = lazyWithRetry(() => import('./auth/Auth'));
const UserHub = lazyWithRetry(() => import('./user/UserHub'));
const UserProfile = lazyWithRetry(() => import('./user/UserProfile'));
const OwnerProfile = lazyWithRetry(() => import('./owner/OwnerProfile'));
const OwnerSettings = lazyWithRetry(() => import('./owner/OwnerSettings'));
const OwnerShop = lazyWithRetry(() => import('./owner/OwnerShop'));
const OwnerDashboard = lazyWithRetry(() => import('./owner/OwnerDashboard'));
const Ingredients = lazyWithRetry(() => import('./owner/Ingredients'));
const ShopPage = lazyWithRetry(() => import('./owner/ShopPage'));
const DevOverviewDashboard = lazyWithRetry(() => import('./dev/DevOverviewDashboard'));
const DevDashboard = lazyWithRetry(() => import('./dev/DevDashboard'));
const DevUserAccounts = lazyWithRetry(() => import('./dev/DevUserAccounts'));
const DevProfile = lazyWithRetry(() => import('./dev/DevProfile'));
const Orders = lazyWithRetry(() => import('./operations/Orders'));
const Calendar = lazyWithRetry(() => import('./operations/Calendar'));
const Analytics = lazyWithRetry(() => import('./operations/Analytics'));
const OrderMonitoring = lazyWithRetry(() => import('./operations/OrderMonitoring'));
const POSCustomer = lazyWithRetry(() => import('./operations/POSCustomer'));
const ReservationPOS = lazyWithRetry(() => import('./operations/ReservationPOS'));
const TransactionTracker = lazyWithRetry(() => import('./components/TransactionTracker'));

// Routes that render the clean book-inspired mobile frontend for
// guests and regular users (not Owner / Mod).
const USER_FRONTEND_PATHS = [
  '/',
  '/social',
  '/food',
  '/product',
  '/services',
  '/profile',
  '/user/profile',
  '/login',
  '/signup',
  '/connect',
  '/chat',
  '/track',
  '/transaction',
];

function isUserFrontendPath(pathname) {
  return USER_FRONTEND_PATHS.includes(pathname) || pathname.startsWith('/shop/');
}

function RoleRoute({ roles, children }) {
  const { user, isAuthenticated } = useAuth();
  return isAuthenticated && roles.includes(user.role) ? children : <Navigate to="/login" replace />;
}

/** Cream book-inspired wrapper — for guests and regular User accounts. */
function UserFrontendLayout({ children }) {
  return (
    <div className="book-shell">
      {children}
    </div>
  );
}

function AccountReviewNotice({ status, logout, message }) {
  const isChecking = status === 'checking';
  const hasError = status === 'error';
  const isDeclined = status === 'declined';
  return (
    <main className="account-review-notice">
      <p className="eyebrow">Account review</p>
      <h1>
        {isChecking
          ? 'Checking your account'
          : hasError
            ? 'Account service unavailable'
            : isDeclined
              ? 'Your account was not approved'
              : 'Your account is awaiting review'}
      </h1>
      <p>
        {message || (isChecking
          ? 'Verifying your account approval with the review service.'
          : hasError
            ? 'Your account status could not be verified. Please log out and try again later.'
            : isDeclined
              ? 'A moderator has declined this account. Please contact the site team if you believe this was a mistake.'
              : 'A moderator needs to review and approve your account before you can access the public community.')}
      </p>
      {!isChecking && <button type="button" onClick={logout}>Log out</button>}
    </main>
  );
}

/**
 * Book-inspired cream dashboard wrapper for Owner and Mod accounts.
 * Mod accounts are limited to the account-management routes below.
 */
function AdminLayout({ children }) {
  const { accountSyncError } = useAuth();
  return (
    <DashboardShell>
      {accountSyncError && <p className="account-review-error" role="alert">{accountSyncError}</p>}
      <ErrorBoundary>{children}</ErrorBoundary>
    </DashboardShell>
  );
}

/**
 * Routes available inside the Owner/Mod dashboard layout.
 */
function OwnerDevRoutes() {
  return (
    <Routes>
      {/* ── Owner default landing & public marketplace previews ── */}
      <Route path="/" element={<Navigate to="/owner/dashboard" replace />} />
      <Route path="/social" element={<Navigate to="/owner/dashboard" replace />} />
      <Route path="/food"          element={<Food />} />
      <Route path="/product"       element={<Product />} />
      <Route path="/services"      element={<Services />} />
      <Route path="/profile"       element={<UserProfile />} />
      <Route path="/user/profile"  element={<UserProfile />} />
      <Route path="/connect" element={<Navigate to="/owner/dashboard" replace />} />

      {/* ── Owner pages (Settings placed right after Profile) ── */}
      <Route path="/owner/dashboard"    element={<RoleRoute roles={['Owner']}><PinProtectedWrapper pageKey="dashboard" title="Dashboard Locked"><OwnerDashboard /></PinProtectedWrapper></RoleRoute>} />
      <Route path="/owner/profile"      element={<RoleRoute roles={['Owner']}><OwnerProfile /></RoleRoute>} />
      <Route path="/owner/settings"     element={<RoleRoute roles={['Owner']}><PinProtectedWrapper pageKey="settings" title="Settings Locked"><OwnerSettings /></PinProtectedWrapper></RoleRoute>} />
      <Route path="/settings"           element={<RoleRoute roles={['Owner']}><PinProtectedWrapper pageKey="settings" title="Settings Locked"><OwnerSettings /></PinProtectedWrapper></RoleRoute>} />
      <Route path="/owner/information"  element={<Navigate to="/owner/settings?tab=preferences" replace />} />
      <Route path="/owner/info"         element={<Navigate to="/owner/settings?tab=preferences" replace />} />
      <Route path="/owner/shop"         element={<RoleRoute roles={['Owner']}><PinProtectedWrapper pageKey="shop" title="Shop Catalog Locked"><OwnerShop /></PinProtectedWrapper></RoleRoute>} />
      <Route path="/ingredients"        element={<RoleRoute roles={['Owner', 'Dev']}><PinProtectedWrapper pageKey="inventory" title="Inventory Locked"><Ingredients /></PinProtectedWrapper></RoleRoute>} />
      <Route path="/shop/:shopEmail"    element={<ShopPage />} />

      {/* Verification Queue relocated natively inside Owner Settings */}
      <Route path="/owner/reviews"      element={<Navigate to="/owner/settings?tab=verification" replace />} />

      {/* ── Dev pages ── */}
      <Route path="/dev"           element={<RoleRoute roles={['Dev']}><DevOverviewDashboard /></RoleRoute>} />
      <Route path="/dev/community" element={<RoleRoute roles={['Dev']}><DevDashboard /></RoleRoute>} />
      <Route path="/dev/users"     element={<RoleRoute roles={['Dev']}><DevUserAccounts viewType="users" /></RoleRoute>} />
      <Route path="/dev/shops"     element={<RoleRoute roles={['Dev']}><DevUserAccounts viewType="shops" /></RoleRoute>} />
      <Route path="/dev/all"       element={<RoleRoute roles={['Dev']}><DevUserAccounts viewType="all" /></RoleRoute>} />
      <Route path="/dev/profile"   element={<RoleRoute roles={['Dev']}><DevProfile /></RoleRoute>} />

      {/* ── Operations / POS pages ── */}
      <Route path="/orders"           element={<RoleRoute roles={['Owner', 'Dev']}><PinProtectedWrapper pageKey="pos-staff" title="Staff POS Locked"><Orders /></PinProtectedWrapper></RoleRoute>} />
      <Route path="/pos-staff"        element={<RoleRoute roles={['Owner', 'Dev']}><PinProtectedWrapper pageKey="pos-staff" title="Staff POS Locked"><Orders /></PinProtectedWrapper></RoleRoute>} />
      <Route path="/reservation"      element={<RoleRoute roles={['Owner', 'Dev']}><PinProtectedWrapper pageKey="pos-customer" title="Customer POS Locked"><POSCustomer /></PinProtectedWrapper></RoleRoute>} />
      <Route path="/pos-reservation"  element={<RoleRoute roles={['Owner', 'Dev']}><PinProtectedWrapper pageKey="reservation" title="Reservation Locked"><ReservationPOS /></PinProtectedWrapper></RoleRoute>} />
      <Route path="/pos-customer"     element={<RoleRoute roles={['Owner', 'Dev']}><PinProtectedWrapper pageKey="pos-customer" title="Customer POS Locked"><POSCustomer /></PinProtectedWrapper></RoleRoute>} />
      <Route path="/calendar"         element={<RoleRoute roles={['Owner', 'Dev']}><PinProtectedWrapper pageKey="calendar" title="Calendar Locked"><Calendar /></PinProtectedWrapper></RoleRoute>} />
      <Route path="/analytics"        element={<RoleRoute roles={['Owner', 'Dev']}><PinProtectedWrapper pageKey="analytics" title="Analytics Locked"><Analytics /></PinProtectedWrapper></RoleRoute>} />
      <Route path="/order-monitoring" element={<RoleRoute roles={['Owner', 'Dev']}><PinProtectedWrapper pageKey="monitoring" title="Order Monitoring Locked"><OrderMonitoring /></PinProtectedWrapper></RoleRoute>} />
      <Route path="/chat"             element={<RoleRoute roles={['Owner', 'Dev']}><ChatHub /></RoleRoute>} />
      <Route path="/track"            element={<TransactionTracker />} />
      <Route path="/transaction"      element={<TransactionTracker />} />

      {/* ── Auth pages (redirect logged-in Owner/Dev to their workspace) ── */}
      <Route path="/login"  element={<Navigate to="/owner/dashboard" replace />} />
      <Route path="/signup" element={<Navigate to="/owner/dashboard" replace />} />

      {/* ── Fallback ── */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

/**
 * Root layout switcher.
 * - Owner / Dev → AdminLayout (DashboardShell).
 * - Guests / Users → UserFrontendLayout for public paths, AdminLayout for protected paths.
 */
function AppShell() {
  const location = useLocation();
  const { user, isAuthenticated, logout, accountReady, accountSyncError } = useAuth();
  const isOwnerOrDev = isAuthenticated && (user?.role === 'Owner' || user?.role === 'Dev');
  const isModManagementPath = location.pathname.startsWith('/dev');
  const onUserFrontend = isUserFrontendPath(location.pathname);

  if (isAuthenticated && !accountReady) {
    return (
      <UserFrontendLayout>
        <AccountReviewNotice
          status={accountSyncError ? 'error' : 'checking'}
          message={accountSyncError}
          logout={logout}
        />
      </UserFrontendLayout>
    );
  }

  if (isAuthenticated && user?.role === 'User' && user.approvalStatus !== 'approved') {
    return (
      <UserFrontendLayout>
        <AccountReviewNotice status={user.approvalStatus} logout={logout} />
      </UserFrontendLayout>
    );
  }

  if (user?.role === 'Dev' && !isModManagementPath) {
    return <Navigate to="/dev" replace />;
  }

  // Owner accounts keep the dashboard sidebar on every route.
  if (isOwnerOrDev) {
    return (
      <AdminLayout>
        <OwnerDevRoutes />
      </AdminLayout>
    );
  }

  // Regular user / guest routing (with visibility guard on public terminals)
  return onUserFrontend ? (
    <UserFrontendLayout>
      <ErrorBoundary>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/social" element={<Home />} />
          <Route path="/food"         element={<Food />} />
          <Route path="/product"      element={<Product />} />
          <Route path="/services"     element={<Services />} />
          <Route path="/profile"      element={<UserProfile />} />
          <Route path="/user/profile" element={<UserProfile />} />
          <Route path="/connect" element={<Connect />} />
          <Route path="/chat" element={<RoleRoute roles={['User', 'Owner', 'Dev']}><ChatHub /></RoleRoute>} />
          <Route path="/track" element={<RoleRoute roles={['User', 'Owner', 'Dev']}><TransactionTracker /></RoleRoute>} />
          <Route path="/transaction" element={<RoleRoute roles={['User', 'Owner', 'Dev']}><TransactionTracker /></RoleRoute>} />
          <Route path="/order-monitoring" element={<RoleRoute roles={['Owner', 'Dev']}><OrderMonitoring /></RoleRoute>} />
          <Route path="/pos-customer" element={<RoleRoute roles={['Owner', 'Dev']}><POSCustomer /></RoleRoute>} />
          <Route path="/reservation" element={<RoleRoute roles={['Owner', 'Dev']}><POSCustomer /></RoleRoute>} />
          <Route path="/orders" element={<RoleRoute roles={['Owner', 'Dev']}><Orders /></RoleRoute>} />
          <Route path="/pos-staff" element={<RoleRoute roles={['Owner', 'Dev']}><Orders /></RoleRoute>} />
          <Route path="/pos-reservation" element={<RoleRoute roles={['Owner', 'Dev']}><ReservationPOS /></RoleRoute>} />
          <Route path="/calendar" element={<RoleRoute roles={['Owner', 'Dev']}><Calendar /></RoleRoute>} />
          <Route path="/analytics" element={<RoleRoute roles={['Owner', 'Dev']}><Analytics /></RoleRoute>} />
          <Route path="/shop/:shopEmail" element={<ShopPage />} />
          <Route path="/login"        element={<Auth initialMode="login" />} />
          <Route path="/signup"       element={<Auth initialMode="signup" />} />
          <Route path="/settings"     element={<RoleRoute roles={['Owner']}><OwnerSettings /></RoleRoute>} />
          <Route path="/owner/settings" element={<RoleRoute roles={['Owner']}><OwnerSettings /></RoleRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ErrorBoundary>
    </UserFrontendLayout>
  ) : (
    <div className="app-container">
      <ErrorBoundary>
        <Routes>
          <Route path="/user" element={<RoleRoute roles={['User', 'Owner', 'Dev']}><UserHub /></RoleRoute>} />
          <Route path="/connect" element={<Connect />} />
          <Route path="/chat" element={<RoleRoute roles={['User', 'Owner', 'Dev']}><ChatHub /></RoleRoute>} />
          <Route path="/track" element={<RoleRoute roles={['User', 'Owner', 'Dev']}><PilotFeatureUnavailable feature="Order tracking" /></RoleRoute>} />
          <Route path="/transaction" element={<RoleRoute roles={['User', 'Owner', 'Dev']}><PilotFeatureUnavailable feature="Order tracking" /></RoleRoute>} />
          <Route path="/shop/:shopEmail" element={<ShopPage />} />
          <Route path="/settings" element={<RoleRoute roles={['Owner']}><OwnerSettings /></RoleRoute>} />
          <Route path="/owner/settings" element={<RoleRoute roles={['Owner']}><OwnerSettings /></RoleRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ErrorBoundary>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ShopSettingsProvider>
          <HashRouter>
            <OperationsProvider>
              <ReviewsProvider>
                <ChatProvider>
                  <Suspense fallback={<div style={{ padding: 32, textAlign: 'center', color: 'var(--color-text-muted, #57654F)' }}>Loading...</div>}>
                    <AppShell />
                  </Suspense>
                </ChatProvider>
              </ReviewsProvider>
            </OperationsProvider>
            <AgeGateModal />
            <CookieConsentBanner />
            <PrivacyPolicyModal />
          </HashRouter>
        </ShopSettingsProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
