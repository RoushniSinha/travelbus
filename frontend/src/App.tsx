import React, { useState, useEffect, lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, db } from './firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';

// Layouts
import UserLayout from './components/layout/UserLayout';
import AdminLayout from './components/layout/AdminLayout';

// Components
import LoadingSpinner from './components/common/LoadingSpinner';

// Lazy load pages for better performance
const HomePage = lazy(() => import('./pages/user/HomePage'));
const LoginPage = lazy(() => import('./pages/user/LoginPage'));
const RegisterPage = lazy(() => import('./pages/user/RegisterPage'));
const SearchResultsPage = lazy(() => import('./pages/user/SearchResultsPage'));
const BusDetailPage = lazy(() => import('./pages/user/BusDetailPage'));
const SeatSelectionPage = lazy(() => import('./pages/user/SeatSelectionPage'));
const PassengerDetailsPage = lazy(() => import('./pages/user/PassengerDetailsPage'));
const PaymentPage = lazy(() => import('./pages/user/PaymentPage'));
const BookingConfirmPage = lazy(() => import('./pages/user/BookingConfirmPage'));
const MyBookingsPage = lazy(() => import('./pages/user/MyBookingsPage'));
const ProfilePage = lazy(() => import('./pages/user/ProfilePage'));
const StoriesPage = lazy(() => import('./pages/user/StoriesPage'));
const ForumPage = lazy(() => import('./pages/user/ForumPage'));
const LiveTrackingPage = lazy(() => import('./pages/user/LiveTrackingPage'));
const PopularRoutesPage = lazy(() => import('./pages/user/PopularRoutesPage'));
const NotificationsPage = lazy(() => import('./pages/user/NotificationsPage'));
const ForgotPasswordPage = lazy(() => import('./pages/user/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/user/ResetPasswordPage'));

// Admin Pages
const AdminLoginPage = lazy(() => import('./pages/admin/AdminLoginPage'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminBusesPage = lazy(() => import('./pages/admin/AdminBusesPage'));
const AdminBookingsPage = lazy(() => import('./pages/admin/AdminBookingsPage'));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage'));
const AdminStoriesPage = lazy(() => import('./pages/admin/AdminStoriesPage'));
const AdminCouponsPage = lazy(() => import('./pages/admin/AdminCouponsPage'));
const AdminNotificationsPage = lazy(() => import('./pages/admin/AdminNotificationsPage'));
const AdminForumPage = lazy(() => import('./pages/admin/AdminForumPage'));

import { Toaster } from 'sonner';

// Protected Route Components
const UserProtectedRoute = ({ user, children }: { user: any; children: React.ReactNode }) => {
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

const AdminProtectedRoute = ({ user, role, children }: { user: any; role: string | null; children: React.ReactNode }) => {
  if (!user || role !== 'admin') return <Navigate to="/admin/login" replace />;
  return <>{children}</>;
};

function App() {
  const [authState, setAuthState] = useState<{
    user: any;
    role: string | null;
    loading: boolean;
  }>({
    user: null,
    role: null,
    loading: true,
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        if (firebaseUser) {
          // Fetch user role from Firestore
          const userDocRef = doc(db, 'users', firebaseUser.uid);
          const userDoc = await getDoc(userDocRef);
          
          const isAdminEmail = firebaseUser.email === "rsdivinelight11@gmail.com";
          const userRole = isAdminEmail ? 'admin' : (userDoc.exists() ? (userDoc.data().role || 'user') : 'user');
          const normalizedEmail = (firebaseUser.email || '').toLowerCase().trim();

          const userData = {
            uid: firebaseUser.uid,
            name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
            email: normalizedEmail,
            role: userRole,
            avatar: firebaseUser.photoURL,
            isActive: true
          };

          // Ensure admin doc exists in Firestore
          if (isAdminEmail) {
            try {
              await setDoc(userDocRef, { ...userData, createdAt: new Date().toISOString() }, { merge: true });
            } catch (e) {
              console.error("Error ensuring admin doc:", e);
            }
          }

          // Universal Sync to MongoDB
          try {
            await fetch('/api/auth/sync', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(userData)
            });
          } catch (syncErr) {
            console.error("Universal Sync Error:", syncErr);
          }

          setAuthState({
            user: firebaseUser,
            role: userRole,
            loading: false
          });
        } else {
          setAuthState({
            user: null,
            role: null,
            loading: false
          });
        }
      } catch (error: any) {
        console.error("Auth Initialization Error:", error);
        // Fallback to basic auth state if Firestore fails
        setAuthState({
          user: firebaseUser,
          role: firebaseUser?.email === "rsdivinelight11@gmail.com" ? 'admin' : 'user',
          loading: false
        });
      }
    });

    return () => unsubscribe();
  }, []);

  if (authState.loading) return <LoadingSpinner />;

  return (
    <>
      <Toaster position="top-right" richColors />
      <Suspense fallback={<LoadingSpinner />}>
        <Routes>
          {/* User Routes */}
          <Route element={<UserLayout user={authState.user} role={authState.role} />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={authState.user ? <Navigate to="/" /> : <LoginPage />} />
            <Route path="/register" element={authState.user ? <Navigate to="/" /> : <RegisterPage />} />
            <Route path="/forgot-password" element={authState.user ? <Navigate to="/" /> : <ForgotPasswordPage />} />
            <Route path="/reset-password" element={authState.user ? <Navigate to="/" /> : <ResetPasswordPage />} />
            <Route path="/search" element={<SearchResultsPage />} />
            <Route path="/bus/:id" element={<BusDetailPage />} />
            <Route path="/stories" element={<StoriesPage />} />
            <Route path="/forum" element={<ForumPage />} />
            
            {/* Protected User Routes */}
            <Route path="/seat-selection" element={<UserProtectedRoute user={authState.user}><SeatSelectionPage /></UserProtectedRoute>} />
            <Route path="/booking/passengers" element={<UserProtectedRoute user={authState.user}><PassengerDetailsPage /></UserProtectedRoute>} />
            <Route path="/booking/payment" element={<UserProtectedRoute user={authState.user}><PaymentPage /></UserProtectedRoute>} />
            <Route path="/booking/confirm" element={<UserProtectedRoute user={authState.user}><BookingConfirmPage /></UserProtectedRoute>} />
            <Route path="/my-bookings" element={<UserProtectedRoute user={authState.user}><MyBookingsPage /></UserProtectedRoute>} />
            <Route path="/profile" element={<UserProtectedRoute user={authState.user}><ProfilePage /></UserProtectedRoute>} />
            <Route path="/notifications" element={<UserProtectedRoute user={authState.user}><NotificationsPage /></UserProtectedRoute>} />
            <Route path="/live-tracking" element={<LiveTrackingPage />} />
            <Route path="/popular-routes" element={<PopularRoutesPage />} />
          </Route>

          {/* Admin Routes */}
          <Route path="/admin/login" element={authState.user && authState.role === 'admin' ? <Navigate to="/admin" /> : <AdminLoginPage />} />
          <Route element={<AdminProtectedRoute user={authState.user} role={authState.role}><AdminLayout admin={authState.user} /></AdminProtectedRoute>}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/buses" element={<AdminBusesPage />} />
            <Route path="/admin/bookings" element={<AdminBookingsPage />} />
            <Route path="/admin/users" element={<AdminUsersPage />} />
            <Route path="/admin/stories" element={<AdminStoriesPage />} />
            <Route path="/admin/coupons" element={<AdminCouponsPage />} />
            <Route path="/admin/notifications" element={<AdminNotificationsPage />} />
            <Route path="/admin/forum" element={<AdminForumPage />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </Suspense>
    </>
  );
}

export default App;
