import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DatasetProvider } from './context/DatasetContext';
import ErrorBoundary from './components/ErrorBoundary';
import { ToastProvider } from './components/Toast';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ProductsPage from './pages/ProductsPage';
import InventoryPage from './pages/InventoryPage';
import SalesEntryPage from './pages/SalesEntryPage';
import SalesHistoryPage from './pages/SalesHistoryPage';
import StockAlertsPage from './pages/StockAlertsPage';
import ForecastingPage from './pages/ForecastingPage';
import AiAssistantPage from './pages/AiAssistantPage';
import DataUploadPage from './pages/DataUploadPage';
import ReportsPage from './pages/ReportsPage';
import AnalyticsPage from './pages/AnalyticsPage';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900" />
      </div>
    );
  }
  return user ? children : <Navigate to="/login" replace />;
}

function AppRoutes() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="inventory" element={<InventoryPage />} />
        <Route path="sales/new" element={<SalesEntryPage />} />
        <Route path="sales" element={<SalesHistoryPage />} />
        <Route path="alerts" element={<StockAlertsPage />} />
        <Route path="forecasting" element={<ForecastingPage />} />
        <Route path="assistant" element={<AiAssistantPage />} />
        <Route path="upload" element={<DataUploadPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
        <DatasetProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </DatasetProvider>
      </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
