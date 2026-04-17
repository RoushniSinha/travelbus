import { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import UserNavbar from './UserNavbar';
import Footer from './Footer';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import LiveTrackerCard from '../user/LiveTrackerCard';

export default function UserLayout({ user, role }: { user: any; role: string | null }) {
  const location = useLocation();
  const [lastNotificationId, setLastNotificationId] = useState<string | null>(null);

  // List of pages where the tracker should appear
  const showTracker = ['/', '/search', '/popular-routes', '/my-bookings'].includes(location.pathname);

  useEffect(() => {
    if (!user) return;

    const checkNotifications = async () => {
      try {
        const res = await fetch(`/api/notifications?uid=${user.uid}`);
        if (!res.ok) {
          if (res.status === 503) return; // DB down, silent fail
          throw new Error(`Server responded with ${res.status}`);
        }
        const data = await res.json();
        if (data.success && data.notifications.length > 0) {
          const latest = data.notifications[0];
          if (latest._id !== lastNotificationId) {
            // Show toast if it's a new notification and not too old (e.g. within last 1 minute)
            const createdAt = new Date(latest.createdAt).getTime();
            const now = new Date().getTime();
            if (now - createdAt < 60000) {
              toast(latest.title, {
                description: latest.message,
                action: {
                  label: 'View',
                  onClick: () => window.location.href = '/notifications'
                }
              });
            }
            setLastNotificationId(latest._id);
          }
        }
      } catch (e: any) {
        // Silent fail for polling
        if (e.name !== 'TypeError') {
          console.warn("Notification polling error:", e.message);
        }
      }
    };

    const interval = setInterval(checkNotifications, 30000); // Poll every 30 seconds
    checkNotifications(); // Initial check

    return () => clearInterval(interval);
  }, [user, lastNotificationId]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 font-sans transition-colors">
      <UserNavbar user={user} role={role} />
      <main className="flex-grow relative">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>

        {/* Floating Live Tracker Card */}
        {showTracker && (
          <div className="fixed bottom-24 right-6 z-40 w-72 hidden md:block group">
            <LiveTrackerCard compact />
            <div className="absolute -top-2 -right-2 bg-red-600 text-white text-[8px] font-black px-2 py-1 rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity uppercase tracking-widest">
              Live Now
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
