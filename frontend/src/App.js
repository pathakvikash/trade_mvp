import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import React, { Suspense, useEffect } from 'react';
import ErrorBoundary from './components/ErrorBoundary';
import useMarketStore from './store/marketStore';
import useUserStore from './store/userStore';

const Home = React.lazy(() => import('./pages/Home'));
const Dashboard = React.lazy(() => import('./pages/Dashboard'));
const Trade = React.lazy(() => import('./pages/Trade'));
const Portfolio = React.lazy(() => import('./pages/Portfolio'));
const Derivatives = React.lazy(() => import('./pages/Derivatives'));
const Liquidation = React.lazy(() => import('./pages/Liquidation'));
const Settings = React.lazy(() => import('./pages/Settings'));
const Login = React.lazy(() => import('./pages/Login'));
const Sso = React.lazy(() => import('./pages/Sso'));
const Register = React.lazy(() => import('./pages/register'));
const Market = React.lazy(() => import('./pages/Market'));
const Stocks = React.lazy(() => import('./pages/Stocks'));
const News = React.lazy(() => import('./pages/News'));
const NewsItem = React.lazy(() => import('./pages/NewsItem'));
const Bots = React.lazy(() => import('./pages/Bots'));
const Docs = React.lazy(() => import('./pages/Docs'));
const NotFound = React.lazy(() => import('./pages/NotFound'));

// Sign-in pages show no live data; everywhere else (and always once logged in) the market socket connects and stays up.
const AUTH_PAGES = /^\/(login|register|sso)(\/|$)/;
function MarketSocket() {
  const token = useUserStore((s) => s.token);
  const { pathname } = useLocation();
  const live = !!token || !AUTH_PAGES.test(pathname);
  useEffect(() => (live ? useMarketStore.getState().initSocket() : undefined), [live]);
  return null;
}

function App() {
  const publicRoutes = [
    { path: '/', element: <Home />, index: true },
    { path: '/login', element: <Login /> },
    { path: '/register', element: <Register /> },
    { path: '/sso', element: <Sso /> },
    { path: '/market', element: <Market /> },
    { path: '/stocks', element: <Stocks /> },
    { path: '/news', element: <News /> },
    { path: '/news/:id', element: <NewsItem /> },
    { path: '/docs', element: <Docs /> },
    { path: '/markets', element: <Navigate to="/market" replace /> },
  ];

  const protectedRoutes = [
    { path: '/dashboard', element: <Dashboard /> },
    { path: '/trade', element: <Trade /> },
    { path: '/derivatives', element: <Derivatives /> },
    { path: '/portfolio', element: <Portfolio /> },
    { path: '/bots', element: <Bots /> },
    { path: '/liquidation', element: <Liquidation /> },
    { path: '/alerts', element: <Navigate to="/trade?alerts=1" replace /> },
    { path: '/settings/*', element: <Settings /> },
  ];
  return (
    <BrowserRouter>
      <MarketSocket />
      <Suspense fallback={<div className="p-4 text-sm text-slate-500">Loading...</div>}>
        <Routes>
          {/* Public Routes */}
          <Route path='/' element={<Layout />}>
            {publicRoutes.map(({ path, element, index }) => (
              <Route
                key={path}
                path={index ? undefined : path.replace('/', '')}
                index={index}
                element={<ErrorBoundary>{element}</ErrorBoundary>}
              />
            ))}

            {/* Protected Routes (automatically wrapped) */}
            {protectedRoutes.map(({ path, element }) => (
              <Route
                key={path}
                path={path.replace('/', '')}
                element={
                  <ProtectedRoute>
                    <ErrorBoundary>{element}</ErrorBoundary>
                  </ProtectedRoute>
                }
              />
            ))}

            {/* Unknown paths: signed-out users go to login (as protected routes do), others see NotFound */}
            <Route
              path='*'
              element={
                <ProtectedRoute>
                  <ErrorBoundary><NotFound /></ErrorBoundary>
                </ProtectedRoute>
              }
            />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
