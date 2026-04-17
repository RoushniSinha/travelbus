import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bell, Check, Trash2, Calendar, Ticket, Info, AlertCircle, CheckCircle2 } from 'lucide-react';
import { auth } from '../../firebase';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useNavigate } from 'react-router-dom';

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const fetchNotifications = async () => {
    if (!auth.currentUser) return;
    try {
      const res = await fetch(`/api/notifications?uid=${auth.currentUser.uid}`);
      const data = await res.json();
      if (data.success) {
        setNotifications(data.notifications);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const markAsRead = async (id: string) => {
    try {
      const res = await fetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
      if (res.ok) {
        setNotifications(prev => prev.map(n => n._id === id ? { ...n, isRead: true } : n));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const markAllAsRead = async () => {
    if (!auth.currentUser) return;
    try {
      const res = await fetch('/api/notifications/read-all', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: auth.currentUser.uid })
      });
      if (res.ok) {
        setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'Booking': return <Ticket className="w-5 h-5 text-blue-500" />;
      case 'Payment': return <CheckCircle2 className="w-5 h-5 text-green-500" />;
      case 'Promotion': return <Info className="w-5 h-5 text-orange-500" />;
      default: return <Bell className="w-5 h-5 text-slate-400" />;
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 py-12 transition-colors dark:bg-slate-950 dark:text-white">
      <div className="max-w-3xl mx-auto px-4 space-y-8">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-bold">Notifications</h1>
            <p className="text-slate-500 font-medium text-sm">Stay updated with your travel alerts</p>
          </div>
          {notifications.some(n => !n.isRead) && (
            <button 
              onClick={markAllAsRead}
              className="text-xs font-bold text-red-600 hover:text-red-700 transition-colors flex items-center gap-2 bg-red-50 px-4 py-2 rounded-full border border-red-100"
            >
              <Check className="w-4 h-4" /> Mark all as read
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <div className="text-center py-20 bg-white dark:bg-slate-900 rounded-[40px] border border-dashed border-slate-200 dark:border-slate-800 space-y-6">
            <div className="w-20 h-20 bg-slate-50 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto border border-slate-200 dark:border-slate-700">
              <Bell className="w-10 h-10 text-slate-400" />
            </div>
            <div className="space-y-2">
              <h2 className="text-2xl font-bold">All caught up!</h2>
              <p className="text-slate-500">No new notifications for you right now.</p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <AnimatePresence mode="popLayout">
              {notifications.map((notification) => (
                <motion.div
                  key={notification._id}
                  layout
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className={`p-6 rounded-3xl border transition-all flex gap-6 items-start ${
                    notification.isRead 
                      ? 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 opacity-70' 
                      : 'bg-white dark:bg-slate-900 border-red-100 dark:border-red-900/30 shadow-lg shadow-red-900/5'
                  }`}
                >
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${
                    notification.isRead ? 'bg-slate-50 dark:bg-slate-800' : 'bg-red-50 dark:bg-red-900/20'
                  }`}>
                    {getIcon(notification.type)}
                  </div>
                  
                  <div className="flex-grow space-y-1">
                    <div className="flex items-center justify-between">
                      <h3 className={`font-bold ${notification.isRead ? 'text-slate-600 dark:text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                        {notification.title}
                      </h3>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        {new Date(notification.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm text-slate-500 font-medium leading-relaxed">
                      {notification.message}
                    </p>
                    {!notification.isRead && (
                      <button 
                        onClick={() => markAsRead(notification._id)}
                        className="text-[10px] font-black uppercase tracking-widest text-red-600 mt-2 hover:underline"
                      >
                        Mark as read
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
