import React, { useState, useEffect } from 'react';
import { MapPin, Bus, Star, Clock, ArrowRight, Search, Calendar } from 'lucide-react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { db } from '../../firebase';
import { collection, getDocs } from 'firebase/firestore';
import { toast } from 'sonner';
import LiveTrackerCard from '../../components/user/LiveTrackerCard';

export default function PopularRoutesPage() {
  const [routes, setRoutes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchRoutes = async () => {
      const querySnapshot = await getDocs(collection(db, 'routes'));
      setRoutes(querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    };
    fetchRoutes();
  }, []);

  const handleBook = (from: string, to: string) => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const todayStr = `${year}-${month}-${day}`;
    
    // Same-Day Late Booking Check (e.g., after 11:45 PM)
    if (now.getHours() === 23 && now.getMinutes() >= 45) {
      toast.error("It's too late to book for today. Please select a future date.");
      // Navigate to tomorrow instead
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tYear = tomorrow.getFullYear();
      const tMonth = String(tomorrow.getMonth() + 1).padStart(2, '0');
      const tDay = String(tomorrow.getDate()).padStart(2, '0');
      const tomorrowStr = `${tYear}-${tMonth}-${tDay}`;
      navigate(`/search?from=${from}&to=${to}&date=${tomorrowStr}`);
      return;
    }

    navigate(`/search?from=${from}&to=${to}&date=${todayStr}`);
  };

  return (
    <div className="min-h-screen bg-slate-50 transition-colors pb-20">
      {/* Hero */}
      <div className="bg-blue-600 py-20 px-4 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl"></div>
        <div className="max-w-7xl mx-auto text-center relative z-10 space-y-6">
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-4xl md:text-6xl font-black text-white tracking-tight"
          >
            Popular <span className="text-blue-200">TravelBus</span> Routes
          </motion.h1>
          <p className="text-blue-100 text-lg max-w-2xl mx-auto">
            Discover the most traveled routes with our premium bus services. Premium comfort, guaranteed.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 -mt-10 relative z-20 space-y-12">
        {/* Featured Live Tracking */}
        <div className="bg-white dark:bg-slate-900 rounded-[40px] p-8 shadow-2xl border border-slate-100 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 bg-red-50 dark:bg-red-900/20 px-4 py-2 rounded-full">
              <span className="w-2 h-2 bg-red-600 rounded-full animate-pulse"></span>
              <span className="text-xs font-black text-red-600 uppercase tracking-widest">Live Monitoring</span>
            </div>
            <h2 className="text-4xl font-black text-slate-900 dark:text-white tracking-tight leading-tight">
              Real-time Fleet <span className="text-red-600">Tracking</span>
            </h2>
            <p className="text-slate-600 dark:text-slate-400 text-lg leading-relaxed">
              Every premium bus in our fleet is equipped with high-precision GPS. Your safety is our priority, which is why we monitor every route 24/7.
            </p>
            <div className="flex flex-wrap gap-4">
              <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Active Buses</p>
                <p className="text-xl font-black text-slate-900 dark:text-white">1,240+</p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Safety Score</p>
                <p className="text-xl font-black text-slate-900 dark:text-white">99.9%</p>
              </div>
            </div>
          </div>
          <div className="relative">
            <LiveTrackerCard fromCity="Mumbai" toCity="Pune" busNumber="MH-01-ELITE" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {routes.map((route, i) => (
            <motion.div 
              key={route.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="bg-white rounded-[32px] border border-slate-100 shadow-xl shadow-slate-200/50 overflow-hidden group hover:border-blue-500/50 transition-all"
            >
              <div className="p-8 space-y-6">
                <div className="flex justify-between items-start">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase tracking-widest">
                      <MapPin className="w-3 h-3" /> From
                    </div>
                    <div className="text-2xl font-black text-slate-900 tracking-tight">{route.fromCity}</div>
                  </div>
                  <div className="w-10 h-10 bg-blue-50 rounded-full flex items-center justify-center">
                    <ArrowRight className="text-blue-600 w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </div>
                  <div className="space-y-1 text-right">
                    <div className="flex items-center gap-2 justify-end text-slate-400 text-xs font-bold uppercase tracking-widest">
                      To <MapPin className="w-3 h-3" />
                    </div>
                    <div className="text-2xl font-black text-slate-900 tracking-tight">{route.toCity}</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 py-6 border-y border-slate-50">
                  <div className="space-y-1">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Distance</div>
                    <div className="font-bold text-slate-900">{route.distance}</div>
                  </div>
                  <div className="space-y-1 text-right">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Duration</div>
                    <div className="font-bold text-slate-900">{route.duration}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Starting from</div>
                    <div className="text-2xl font-black text-blue-600 tracking-tight">₹{route.basePrice}</div>
                  </div>
                  <button 
                    onClick={() => handleBook(route.fromCity, route.toCity)}
                    className="bg-slate-900 text-white px-6 py-3 rounded-2xl font-bold hover:bg-blue-600 transition-all shadow-lg"
                  >
                    Book Now
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
