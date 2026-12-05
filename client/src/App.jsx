import React, { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';

// Components
import Layout from './components/Layout';
import LoadingSpinner from './components/LoadingSpinner';
import ErrorBoundary from './components/ErrorBoundary';

// Lazy load pages
const Home = lazy(() => import('./pages/Home'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Tasks = lazy(() => import('./pages/Tasks'));
const PersonalTasks = lazy(() => import('./pages/PersonalTasks'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Profile = lazy(() => import('./pages/Profile'));
const Employees = lazy(() => import('./pages/Employees'));
const UnassignedEmployees = lazy(() => import('./pages/UnassignedEmployees'));
const AdminOrganizations = lazy(() => import('./pages/AdminOrganizations'));
const AdminPersonalUsers = lazy(() => import('./pages/AdminPersonalUsers'));
const SalaryDashboard = lazy(() => import('./pages/SalaryDashboard'));
const LeaveManagement = lazy(() => import('./pages/LeaveManagement'));
const Attendance = lazy(() => import('./pages/Attendance'));

// Protected Route Component
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  
  if (loading) {
    return <LoadingSpinner />;
  }
  
  return isAuthenticated ? children : <Navigate to="/login" replace />;
};

// Public Route Component (redirect if authenticated)
const PublicRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  
  if (loading) {
    return <LoadingSpinner />;
  }
  
  return !isAuthenticated ? children : <Navigate to="/dashboard" replace />;
};

const SalaryRoute = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner />;
  }

  return user?.mode === 'organization' ? <SalaryDashboard /> : <Navigate to="/dashboard" replace />;
};

function AppContent() {
  return (
    <Router>
      <div className="min-h-screen bg-dark-200">
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={
            <PublicRoute>
              <Suspense fallback={<LoadingSpinner />}>
                <Home />
              </Suspense>
            </PublicRoute>
          } />
          <Route path="/login" element={
            <PublicRoute>
              <Suspense fallback={<LoadingSpinner />}>
                <Login />
              </Suspense>
            </PublicRoute>
          } />
          <Route path="/register" element={
            <PublicRoute>
              <Suspense fallback={<LoadingSpinner />}>
                <Register />
              </Suspense>
            </PublicRoute>
          } />

          {/* Protected Routes */}
          <Route element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/personal-tasks" element={<PersonalTasks />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/salary" element={<SalaryRoute />} />
            <Route path="/leave" element={<LeaveManagement />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/users" element={<Navigate to="/employees" replace />} />
            <Route path="/employees" element={<Employees />} />
            <Route path="/unassigned-employees" element={<UnassignedEmployees />} />
            <Route path="/admin-users" element={<Navigate to="/admin-organizations" replace />} />
            <Route path="/admin-organizations" element={<AdminOrganizations />} />
            <Route path="/admin-personal-users" element={<AdminPersonalUsers />} />
            <Route path="/attendance" element={<Attendance />} />
          </Route>

          {/* Catch all route */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        
        {/* Toast notifications */}
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#1e293b',
              color: '#e2e8f0',
              border: '1px solid #334155',
            },
            success: {
              iconTheme: {
                primary: '#22d3ee',
                secondary: '#1e293b',
              },
            },
            error: {
              iconTheme: {
                primary: '#ef4444',
                secondary: '#1e293b',
              },
            },
          }}
        />
      </div>
    </Router>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
