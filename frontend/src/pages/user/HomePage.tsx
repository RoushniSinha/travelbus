import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Search, MapPin, Calendar, Bus, ArrowRight, Star, ShieldCheck, Clock, Users, MessageSquare, BookOpen, ChevronRight, CheckCircle2 } from 'lucide-react';
import { motion } from 'motion/react';
import { INDIAN_CITIES } from '../../constants/cities';
import { toast } from 'sonner';
import LiveTrackerCard from '../../components/user/LiveTrackerCard';

export default function HomePage() {
  const navigate = useNavigate();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  // Helper to get local YYYY-MM-DD string
  const getLocalDateString = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const [date, setDate] = useState(getLocalDateString(new Date()));

  const todayStr = getLocalDateString(new Date());
  const maxDate = new Date();
  maxDate.setDate(maxDate.getDate() + 90);
  const maxDateStr = getLocalDateString(maxDate);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!from || !to) {
      toast.error("Please enter both source and destination cities.");
      return;
    }

    if (from.trim().toLowerCase() === to.trim().toLowerCase()) {
      toast.error("Source and destination cities cannot be the same.");
      return;
    }

    const now = new Date();
    const currentTodayStr = getLocalDateString(now);
    const selectedDate = new Date(date + 'T00:00:00'); // Ensure local time parsing
    const todayDate = new Date(currentTodayStr + 'T00:00:00');
    
    const limitDate = new Date(maxDateStr + 'T00:00:00');

    if (selectedDate < todayDate) {
      toast.error("Date cannot be in the past.");
      return;
    }

    if (selectedDate > limitDate) {
      toast.error("Date must be within 90 days.");
      return;
    }

    // Same-Day Late Booking Check (e.g., after 11:45 PM)
    const isToday = selectedDate.getTime() === todayDate.getTime();
    if (isToday && now.getHours() === 23 && now.getMinutes() >= 45) {
      toast.error("It's too late to book for today. Please select a future date.");
      return;
    }

    navigate(`/search?from=${from}&to=${to}&date=${date}`);
  };

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors">
      {/* Hero Section */}
      <section className="relative h-[600px] flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 z-0">
          <video 
            autoPlay 
            loop 
            muted 
            playsInline
            className="w-full h-full object-cover opacity-40"
            poster="https://picsum.photos/seed/bus/1920/1080"
          >
            <source src="https://assets.mixkit.co/videos/preview/mixkit-bus-traveling-on-a-highway-4402-small.mp4" type="video/mp4" />
          </video>
          <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/80 to-background"></div>
        </div>

        <div className="relative z-10 max-w-5xl mx-auto px-4 text-center space-y-12">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <h1 className="text-6xl md:text-7xl font-bold tracking-tighter text-white">
              Travel with <span className="text-red-600">Premium</span> Comfort
            </h1>
            <p className="text-xl text-slate-400 font-medium max-w-2xl mx-auto">
              Premium bus travel experience across India. Book your journey in seconds.
            </p>
          </motion.div>

          {/* Search Bar */}
          <motion.form 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            onSubmit={handleSearch}
            className="bg-white p-4 rounded-[32px] border border-slate-200 shadow-2xl flex flex-col md:flex-row gap-4 items-center transition-colors"
          >
            <div className="flex-1 flex items-center gap-4 px-6 py-4 bg-slate-50 rounded-2xl border border-slate-200 focus-within:border-red-600 transition-all">
              <MapPin className="w-5 h-5 text-red-600" />
              <input 
                type="text" 
                placeholder="From City" 
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                list="cities-from"
                className="bg-transparent border-none focus:ring-0 text-slate-900 font-bold placeholder:text-slate-500 w-full"
              />
              <datalist id="cities-from">
                {INDIAN_CITIES.map(city => (
                  <option key={city} value={city} />
                ))}
              </datalist>
            </div>
            <div className="flex-1 flex items-center gap-4 px-6 py-4 bg-slate-50 rounded-2xl border border-slate-200 focus-within:border-red-600 transition-all">
              <MapPin className="w-5 h-5 text-red-600" />
              <input 
                type="text" 
                placeholder="To City" 
                value={to}
                onChange={(e) => setTo(e.target.value)}
                list="cities-to"
                className="bg-transparent border-none focus:ring-0 text-slate-900 font-bold placeholder:text-slate-500 w-full"
              />
              <datalist id="cities-to">
                {INDIAN_CITIES.map(city => (
                  <option key={city} value={city} />
                ))}
              </datalist>
            </div>
            <div className="flex-1 flex items-center gap-4 px-6 py-4 bg-slate-50 rounded-2xl border border-slate-200 focus-within:border-red-600 transition-all">
              <Calendar className="w-5 h-5 text-red-600" />
              <input 
                type="date" 
                value={date}
                min={todayStr}
                max={maxDateStr}
                onChange={(e) => setDate(e.target.value)}
                className="bg-transparent border-none focus:ring-0 text-slate-900 font-bold w-full"
              />
            </div>
            <button 
              type="submit"
              className="bg-red-600 text-white px-10 py-5 rounded-2xl font-bold hover:bg-red-700 transition-all shadow-lg shadow-red-900/20 w-full md:w-auto"
            >
              Search
            </button>
          </motion.form>
        </div>
      </section>

      {/* Popular Routes Section */}
      <section className="py-24 max-w-7xl mx-auto px-4 space-y-12">
        <div className="flex justify-between items-end">
          <div className="space-y-2">
            <h2 className="text-4xl font-bold text-slate-900 dark:text-white">Popular Routes</h2>
            <p className="text-slate-500 dark:text-slate-400 font-medium">Most traveled destinations by our community</p>
          </div>
          <Link to="/search" className="text-red-600 font-bold flex items-center gap-2 hover:translate-x-1 transition-all">
            View All Routes <ChevronRight className="w-5 h-5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {[
            { from: 'Patna', to: 'Delhi', price: '1250', image: 'patna' },
            { from: 'Mumbai', to: 'Pune', price: '499', image: 'mumbai' },
            { from: 'Delhi', to: 'Agra', price: '899', image: 'delhi' },
            { from: 'Bangalore', to: 'Chennai', price: '799', image: 'bangalore' }
          ].map((route, i) => (
            <motion.div 
              key={i}
              whileHover={{ y: -10 }}
              onClick={() => {
                navigate(`/search?from=${route.from}&to=${route.to}&date=${date}`);
              }}
              className="bg-white dark:bg-slate-800 rounded-[32px] border border-slate-200 dark:border-slate-700 overflow-hidden cursor-pointer group hover:border-red-600/50 transition-all shadow-sm"
            >
              <div className="h-48 relative">
                <img 
                  src={`https://picsum.photos/seed/${route.image}/600/400`} 
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                  alt={route.from}
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent"></div>
                <div className="absolute bottom-4 left-6">
                  <p className="text-xs font-black text-red-600 uppercase tracking-widest">Starting from</p>
                  <p className="text-2xl font-bold text-white">₹{route.price}</p>
                </div>
              </div>
              <div className="p-6 flex items-center justify-between">
                <div className="space-y-1">
                  <p className="font-bold text-slate-900 dark:text-white text-lg">{route.from} → {route.to}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-widest">Daily Service</p>
                </div>
                <div className="w-10 h-10 bg-slate-100 dark:bg-slate-700 rounded-xl flex items-center justify-center border border-slate-200 dark:border-slate-600 group-hover:bg-red-600 transition-colors">
                  <ArrowRight className="w-5 h-5 text-slate-400 dark:text-slate-500 group-hover:text-white" />
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Live Tracking Feature Section */}
      <section className="py-24 max-w-7xl mx-auto px-4">
        <div className="bg-slate-900 rounded-[60px] p-8 md:p-16 overflow-hidden relative group">
          <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-red-600/10 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2"></div>
          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 items-center relative z-10">
            <div className="lg:col-span-7 space-y-8">
              <div className="inline-flex items-center gap-3 bg-red-600/10 border border-red-600/20 px-4 py-2 rounded-full">
                <span className="w-2 h-2 bg-red-600 rounded-full animate-pulse"></span>
                <span className="text-xs font-black text-red-500 uppercase tracking-widest">Live Now</span>
              </div>
              <h2 className="text-5xl md:text-7xl font-black text-white tracking-tighter leading-[1.1]">
                Every Journey, <br />
                <span className="text-red-600">Tracked</span> Live.
              </h2>
              <p className="text-xl text-slate-400 leading-relaxed max-w-2xl">
                Experience the transparency of real-time GPS tracking. Know exactly where your bus is, share your location with family, and plan your arrival with precision.
              </p>
              <div className="flex flex-col sm:flex-row gap-6">
                <Link to="/live-tracking" className="bg-red-600 text-white px-10 py-5 rounded-3xl font-bold hover:bg-red-700 transition-all shadow-2xl shadow-red-900/40 text-center">
                  Try Live Tracker
                </Link>
                <div className="flex items-center gap-4 text-white font-bold">
                  <div className="flex -space-x-4">
                    {[1, 2, 3].map(i => (
                      <div key={i} className="w-12 h-12 rounded-full border-4 border-slate-900 overflow-hidden shadow-lg">
                        <img src={`https://picsum.photos/seed/user${i}/100/100`} alt="User" referrerPolicy="no-referrer" />
                      </div>
                    ))}
                  </div>
                  <span className="text-slate-400 text-sm">Join 10k+ active trackers</span>
                </div>
              </div>
            </div>
            
            <div className="lg:col-span-5">
              <div className="relative">
                <div className="absolute inset-0 bg-red-600/20 blur-[100px] rounded-full scale-110"></div>
                <div className="relative">
                  <LiveTrackerCard fromCity="Delhi" toCity="Mumbai" busNumber="MH-01-ELITE" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why Choose Us Section */}
      <section className="py-24 bg-slate-50 dark:bg-slate-900/50 transition-colors">
        <div className="max-w-7xl mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center space-y-4 mb-16">
            <h2 className="text-5xl font-bold text-slate-900 dark:text-white">Why Choose <span className="text-red-600">TravelBus</span>?</h2>
            <p className="text-slate-600 dark:text-slate-400 text-lg leading-relaxed">
              We've redefined bus travel with a focus on punctuality, safety, and unmatched comfort. Experience the difference with our premium fleet.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              { icon: ShieldCheck, title: 'Verified Safety', desc: 'CCTV monitored and GPS tracked buses.' },
              { icon: Clock, title: 'Punctual Service', desc: '98% on-time departure and arrival rate.' },
              { icon: Star, title: 'Top Ratings', desc: 'Highest rated bus operator in the region.' },
              { icon: Users, title: '24/7 Support', desc: 'Dedicated support team for your journey.' }
            ].map((item, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="bg-white dark:bg-slate-800 p-8 rounded-[32px] border border-slate-200 dark:border-slate-700 space-y-4 shadow-sm"
              >
                <div className="w-12 h-12 bg-red-900/20 rounded-xl flex items-center justify-center border border-red-900/50">
                  <item.icon className="w-6 h-6 text-red-600" />
                </div>
                <h4 className="text-lg font-bold text-slate-900 dark:text-white">{item.title}</h4>
                <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Community Section */}
      <section className="py-24 max-w-7xl mx-auto px-4 space-y-12">
        <div className="text-center space-y-4">
          <h2 className="text-4xl font-bold text-slate-900 dark:text-white">Traveler's Hub</h2>
          <p className="text-slate-600 dark:text-slate-400 font-medium">Connect with fellow travelers and share your experiences</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <Link to="/stories" className="bg-white dark:bg-slate-800 p-10 rounded-[40px] border border-slate-200 dark:border-slate-700 hover:border-red-600/50 transition-all group shadow-sm">
            <div className="flex justify-between items-start mb-8">
              <div className="w-16 h-16 bg-red-900/20 rounded-2xl flex items-center justify-center border border-red-900/50">
                <BookOpen className="w-8 h-8 text-red-600" />
              </div>
              <ArrowRight className="w-6 h-6 text-slate-400 group-hover:text-red-600 group-hover:translate-x-2 transition-all" />
            </div>
            <h3 className="text-3xl font-bold text-slate-900 dark:text-white mb-4">Travel Stories</h3>
            <p className="text-slate-600 dark:text-slate-400 text-lg leading-relaxed">
              Read inspiring travel experiences and tips shared by our community members.
            </p>
          </Link>

          <Link to="/forum" className="bg-white dark:bg-slate-800 p-10 rounded-[40px] border border-slate-200 dark:border-slate-700 hover:border-red-600/50 transition-all group shadow-sm">
            <div className="flex justify-between items-start mb-8">
              <div className="w-16 h-16 bg-blue-900/20 rounded-2xl flex items-center justify-center border border-blue-900/50">
                <MessageSquare className="w-8 h-8 text-blue-500" />
              </div>
              <ArrowRight className="w-6 h-6 text-slate-400 group-hover:text-blue-500 group-hover:translate-x-2 transition-all" />
            </div>
            <h3 className="text-3xl font-bold text-slate-900 dark:text-white mb-4">Community Forum</h3>
            <p className="text-slate-600 dark:text-slate-400 text-lg leading-relaxed">
              Ask questions, get advice, and discuss everything about bus travel in India.
            </p>
          </Link>
        </div>
      </section>
    </div>
  );
}
