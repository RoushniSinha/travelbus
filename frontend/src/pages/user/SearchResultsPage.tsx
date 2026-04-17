import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { Bus, Filter, Star, Clock, MapPin, ChevronRight, Info, Search, Calendar, ChevronLeft, Wifi, Coffee, Tv, Wind, Shield } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { getCityCoords } from '../../lib/cityCoords';
import LiveTrackerCard from '../../components/user/LiveTrackerCard';

export default function SearchResultsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const fromParam = searchParams.get('from') || '';
  const toParam = searchParams.get('to') || '';
  const dateParam = searchParams.get('date') || new Date().toISOString().split('T')[0];

  const [from, setFrom] = useState(fromParam);
  const [to, setTo] = useState(toParam);
  const [date, setDate] = useState(dateParam);

  const [buses, setBuses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dbStatus, setDbStatus] = useState({ connected: true, total: 0 });

  // Filters State
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [selectedTimes, setSelectedTimes] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState('price-low');

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    setFrom(fromParam);
    setTo(toParam);
    setDate(dateParam);
    setCurrentPage(1);
  }, [fromParam, toParam, dateParam]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(`/search?from=${from}&to=${to}&date=${date}`);
  };

  useEffect(() => {
    const fetchBuses = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (fromParam) params.append('from', fromParam);
        if (toParam) params.append('to', toParam);
        if (dateParam) params.append('date', dateParam);
        params.append('sortBy', sortBy);

        const res = await fetch(`/api/buses/search?${params.toString()}`);
        const data = await res.json();
        
        if (data.success) {
          setDbStatus({ 
            connected: data.dbConnected !== false, 
            total: data.totalInDb || 0 
          });
          const busList = data.routes.map((route: any) => {
            const bus = route.busId;
            return {
              id: bus._id,
              routeId: route._id,
              busNumber: bus.busNumber,
              busType: bus.busType,
              operatorName: bus.operatorName || 'TravelBus Express',
              fromCity: route.fromCity,
              toCity: route.toCity,
              departureTime: route.departureTime,
              arrivalTime: route.arrivalTime,
              duration: route.duration,
              price: route.basePrice,
              avgRating: bus.eliteScore || 0,
              amenities: bus.amenities || ['AC', 'Wifi', 'Water'],
              availableSeats: bus.totalSeats || 40,
              rawDepartureTime: route.departureTime
            };
          });
          setBuses(busList);
        }
      } catch (error) {
        console.error("Error fetching buses:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchBuses();
  }, [fromParam, toParam, dateParam, sortBy]);

  // Frontend Filtering and Sorting
  const filteredBuses = useMemo(() => {
    let result = [...buses];

    if (selectedTypes.length > 0) {
      result = result.filter(bus => selectedTypes.includes(bus.busType));
    }

    if (selectedTimes.length > 0) {
      result = result.filter(bus => {
        const hour = parseInt(bus.departureTime.split(':')[0]);
        if (selectedTimes.includes('Morning (6am-12pm)') && hour >= 6 && hour < 12) return true;
        if (selectedTimes.includes('Afternoon (12pm-6pm)') && hour >= 12 && hour < 18) return true;
        if (selectedTimes.includes('Evening (6pm-12am)') && hour >= 18 && hour < 24) return true;
        if (selectedTimes.includes('Night (12am-6am)') && hour >= 0 && hour < 6) return true;
        return false;
      });
    }

    result.sort((a, b) => {
      if (sortBy === 'price-low') return a.price - b.price;
      if (sortBy === 'price-high') return b.price - a.price;
      if (sortBy === 'rating-high') return b.avgRating - a.avgRating;
      if (sortBy === 'departure-early') return a.rawDepartureTime.localeCompare(b.rawDepartureTime);
      return 0;
    });

    return result;
  }, [buses, selectedTypes, selectedTimes, sortBy]);

  const totalPages = Math.ceil(filteredBuses.length / itemsPerPage);
  const paginatedBuses = filteredBuses.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const fromCoords = getCityCoords(fromParam);
  const toCoords = getCityCoords(toParam);
  const positions: [number, number][] = [fromCoords, toCoords];
  const currentBusPos: [number, number] = [
    fromCoords[0] + (toCoords[0] - fromCoords[0]) * 0.4,
    fromCoords[1] + (toCoords[1] - fromCoords[1]) * 0.4
  ];

  const toggleType = (type: string) => {
    setSelectedTypes(prev => prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]);
    setCurrentPage(1);
  };

  const toggleTime = (time: string) => {
    setSelectedTimes(prev => prev.includes(time) ? prev.filter(t => t !== time) : [...prev, time]);
    setCurrentPage(1);
  };

  const getAmenityIcon = (amenity: string) => {
    switch (amenity.toLowerCase()) {
      case 'wifi': return <Wifi className="w-3.5 h-3.5" />;
      case 'water': return <Coffee className="w-3.5 h-3.5" />;
      case 'ac': return <Wind className="w-3.5 h-3.5" />;
      case 'tv': return <Tv className="w-3.5 h-3.5" />;
      default: return <Info className="w-3.5 h-3.5" />;
    }
  };

  const SPECIAL_ROUTES = [
    { from: 'Delhi', to: 'Lucknow', label: 'Delhi ⇄ Lucknow' },
    { from: 'Delhi', to: 'Varanasi', label: 'Delhi ⇄ Varanasi' },
    { from: 'Patna', to: 'Delhi', label: 'Patna ⇄ Delhi' },
    { from: 'Mumbai', to: 'Pune', label: 'Mumbai ⇄ Pune' },
    { from: 'Bangalore', to: 'Chennai', label: 'Bangalore ⇄ Chennai' },
    { from: 'Hyderabad', to: 'Bangalore', label: 'Hyderabad ⇄ Bangalore' },
  ];

  if (loading) return <div className="min-h-screen flex items-center justify-center dark:bg-slate-900"><LoadingSpinner /></div>;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-sans transition-colors">
      {/* Top Search Bar with Back Option */}
      <div className="bg-red-600 dark:bg-red-700 sticky top-0 z-30 shadow-lg py-8 transition-colors">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex flex-col md:flex-row justify-between items-center gap-8">
            <div className="flex items-center gap-6">
              <button 
                onClick={() => navigate('/')}
                className="w-12 h-12 bg-white/10 hover:bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center text-white border border-white/20 transition-all group"
              >
                <ChevronLeft className="w-6 h-6 group-hover:-translate-x-1 transition-transform" />
              </button>
              <div className="flex items-center gap-8">
                <div className="space-y-1">
                  <p className="text-[10px] font-black text-red-100/60 uppercase tracking-[0.3em]">From</p>
                  <h1 className="text-4xl font-black text-white uppercase tracking-tight">{fromParam || 'All Cities'}</h1>
                </div>
                <ChevronRight className="w-8 h-8 text-white/40 mt-4" />
                <div className="space-y-1">
                  <p className="text-[10px] font-black text-red-100/60 uppercase tracking-[0.3em]">To</p>
                  <h1 className="text-4xl font-black text-white uppercase tracking-tight">{toParam || 'All Cities'}</h1>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="bg-white/10 backdrop-blur-md rounded-3xl p-6 border border-white/20 flex items-center gap-6">
                <div className="space-y-1">
                  <p className="text-[10px] font-black text-red-100/60 uppercase tracking-[0.3em]">Date</p>
                  <p className="text-xl font-black text-white">
                    {new Date(dateParam).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' })}
                  </p>
                </div>
                <Calendar className="w-6 h-6 text-white/60" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left Column: Tracking & Filters */}
          <aside className="lg:col-span-4 space-y-8">
            {/* Live Tracking Card */}
            <LiveTrackerCard fromCity={fromParam} toCity={toParam} />

            {/* Special Routes */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm transition-colors">
              <div className="flex items-center gap-2 mb-6">
                <Star className="w-5 h-5 text-red-600 fill-current" />
                <h3 className="font-bold text-slate-900 dark:text-white text-sm">Special Routes</h3>
              </div>
              <div className="space-y-2">
                {SPECIAL_ROUTES.map((route, i) => (
                  <button
                    key={i}
                    onClick={() => navigate(`/search?from=${route.from}&to=${route.to}&date=${dateParam}`)}
                    className={`w-full text-left p-3 rounded-xl text-xs font-bold transition-all border ${
                      fromParam === route.from && toParam === route.to
                        ? 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-900/50 text-red-600'
                        : 'bg-slate-50 dark:bg-slate-900/50 border-transparent text-slate-600 dark:text-slate-400 hover:border-red-200'
                    }`}
                  >
                    {route.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm transition-colors">
              <div className="flex items-center gap-2 mb-6">
                <Filter className="w-5 h-5 text-red-600" />
                <h3 className="font-bold text-slate-900 dark:text-white">Filters</h3>
              </div>
              <div className="space-y-8">
                <div>
                  <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest block mb-4">Bus Type</label>
                  <div className="space-y-3">
                    {['AC Sleeper', 'Non-AC Sleeper', 'AC Seater', 'Luxury'].map(type => (
                      <label key={type} className="flex items-center gap-3 text-slate-600 dark:text-slate-400 cursor-pointer group">
                        <input 
                          type="checkbox" 
                          checked={selectedTypes.includes(type)}
                          onChange={() => toggleType(type)}
                          className="rounded border-slate-300 dark:border-slate-600 text-red-600 focus:ring-red-500 w-4 h-4 bg-transparent" 
                        />
                        <span className="text-sm font-bold group-hover:text-red-600 transition-colors">{type}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest block mb-4">Departure</label>
                  <div className="space-y-3">
                    {['Morning (6am-12pm)', 'Afternoon (12pm-6pm)', 'Evening (6pm-12am)', 'Night (12am-6am)'].map(time => (
                      <label key={time} className="flex items-center gap-3 text-slate-600 dark:text-slate-400 cursor-pointer group">
                        <input 
                          type="checkbox" 
                          checked={selectedTimes.includes(time)}
                          onChange={() => toggleTime(time)}
                          className="rounded border-slate-300 dark:border-slate-600 text-red-600 focus:ring-red-500 w-4 h-4 bg-transparent" 
                        />
                        <span className="text-sm font-bold group-hover:text-red-600 transition-colors">{time}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </aside>

          {/* Results Area - Right Column */}
          <div className="lg:col-span-8 space-y-8">
            <div className="flex justify-between items-center mb-2">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {filteredBuses.length} Buses Available
              </h2>
              <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 font-medium">
                <span>Sort by:</span>
                <select 
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="bg-transparent border-none focus:ring-0 font-bold text-red-600 cursor-pointer"
                >
                  <option value="price-low">Price (Low to High)</option>
                  <option value="price-high">Price (High to Low)</option>
                  <option value="rating-high">Rating (High to Low)</option>
                  <option value="departure-early">Departure (Early to Late)</option>
                </select>
              </div>
            </div>

            {paginatedBuses.length === 0 ? (
              <div className="bg-white dark:bg-slate-800 p-12 rounded-3xl border border-slate-200 dark:border-slate-700 text-center space-y-6 transition-colors shadow-sm">
                <div className="w-20 h-20 bg-red-50 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto text-red-600">
                  <Bus className="w-10 h-10" />
                </div>
                <div className="space-y-2">
                  {!dbStatus.connected ? (
                    <>
                      <h3 className="text-2xl font-black text-slate-900 dark:text-white uppercase">Database Connection Failed</h3>
                      <p className="text-slate-500 dark:text-slate-400 max-w-sm mx-auto">It seems the application cannot reach the server. Please check your <strong>MONGODB_URI</strong> in Vercel settings.</p>
                    </>
                  ) : dbStatus.total === 0 ? (
                    <>
                      <h3 className="text-2xl font-black text-slate-900 dark:text-white uppercase">Initializing Database...</h3>
                      <p className="text-slate-500 dark:text-slate-400 max-w-sm mx-auto">We are seeding the database with 300+ buses and routes for your first visit. Please refresh in a few moments.</p>
                    </>
                  ) : (
                    <>
                      <h3 className="text-2xl font-black text-slate-900 dark:text-white uppercase">No active routes matching your search</h3>
                      <p className="text-slate-500 dark:text-slate-400 max-w-sm mx-auto">We couldn't find buses for this specific route and date. Try exploring all available buses in our fleet.</p>
                    </>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
                  <button 
                    onClick={() => navigate('/search')}
                    className="w-full sm:w-auto bg-red-600 text-white px-8 py-4 rounded-2xl font-black hover:bg-red-700 transition-all shadow-xl shadow-red-900/20 uppercase tracking-widest text-xs"
                  >
                    View All Buses
                  </button>
                  <Link 
                    to="/" 
                    className="w-full sm:w-auto bg-slate-100 dark:bg-slate-700 text-slate-900 dark:text-white px-8 py-4 rounded-2xl font-black hover:bg-slate-200 dark:hover:bg-slate-600 transition-all uppercase tracking-widest text-xs"
                  >
                    Modify Search
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                <AnimatePresence mode="popLayout">
                  {paginatedBuses.map((bus) => (
                    <motion.div 
                      key={bus.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="bg-white dark:bg-slate-800 rounded-[32px] border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-xl hover:border-red-600/30 transition-all overflow-hidden group"
                    >
                      <div className="p-8">
                        <div className="flex flex-col lg:flex-row justify-between gap-10">
                          <div className="flex-grow space-y-8">
                            <div className="flex items-center gap-4">
                              <h3 className="text-2xl font-black text-slate-900 dark:text-white group-hover:text-red-600 transition-colors uppercase tracking-tight">{bus.busType}</h3>
                              <div className="bg-orange-100 text-orange-600 px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5">
                                <Star className="w-3 h-3 fill-current" /> New
                              </div>
                            </div>

                            <div className="flex items-center gap-12">
                              <div className="space-y-1">
                                <div className="text-4xl font-black text-slate-900 dark:text-white tracking-tighter">{bus.departureTime}</div>
                                <div className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em]">{bus.fromCity}</div>
                              </div>
                              <div className="flex-grow flex flex-col items-center gap-2">
                                <div className="h-px bg-slate-200 dark:bg-slate-700 w-full relative">
                                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white dark:bg-slate-800 px-4">
                                    <div className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600"></div>
                                  </div>
                                </div>
                              </div>
                              <div className="space-y-1 text-right">
                                <div className="text-4xl font-black text-slate-900 dark:text-white tracking-tighter">{bus.arrivalTime}</div>
                                <div className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em]">{bus.toCity}</div>
                              </div>
                            </div>
                          </div>

                          <div className="lg:w-64 flex flex-col justify-between items-end border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-slate-700 pt-8 lg:pt-0 lg:pl-10">
                            <div className="text-right space-y-1">
                              <div className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em]">Starting from</div>
                              <div className="text-4xl font-black text-slate-900 dark:text-white">₹{bus.price}</div>
                            </div>
                            <Link 
                              to={`/bus/${bus.id}?date=${dateParam}`}
                              state={{ routeId: bus.routeId, travelDate: dateParam }}
                              className="w-full bg-red-600 text-white py-4 rounded-2xl font-black text-center hover:bg-red-700 transition-all shadow-xl shadow-red-900/20 uppercase tracking-widest text-xs"
                            >
                              View Seats
                            </Link>
                          </div>
                        </div>
                      </div>
                      <div className="bg-slate-50 dark:bg-slate-900/50 px-8 py-4 flex justify-between items-center border-t border-slate-100 dark:border-slate-700">
                        <div className="flex gap-8">
                          {bus.amenities?.slice(0, 4).map((a: string) => (
                            <div key={a} className="flex items-center gap-2.5 text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                              <Info className="w-3.5 h-3.5 text-slate-300" /> {a}
                            </div>
                          ))}
                        </div>
                        <div className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                          Daily Service
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>

                {/* Pagination Controls */}
                {totalPages > 1 && (
                  <div className="flex justify-center items-center gap-4 py-8">
                    <button 
                      onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                      disabled={currentPage === 1}
                      className="p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <div className="flex gap-2">
                      {[...Array(totalPages)].map((_, i) => (
                        <button
                          key={i}
                          onClick={() => setCurrentPage(i + 1)}
                          className={`w-12 h-12 rounded-2xl font-black text-sm transition-all ${
                            currentPage === i + 1 
                              ? 'bg-red-600 text-white shadow-xl shadow-red-900/30' 
                              : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:border-red-600'
                          }`}
                        >
                          {i + 1}
                        </button>
                      ))}
                    </div>
                    <button 
                      onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                      disabled={currentPage === totalPages}
                      className="p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Bottom Special Routes Section */}
            <div className="pt-12 space-y-8">
              <div className="flex items-center gap-3">
                <div className="h-px bg-slate-200 dark:bg-slate-700 flex-grow"></div>
                <h3 className="text-sm font-black text-slate-400 dark:text-slate-500 uppercase tracking-[0.3em]">Explore Special Routes</h3>
                <div className="h-px bg-slate-200 dark:bg-slate-700 flex-grow"></div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {[
                  { from: 'Delhi', to: 'Manali', price: '1200', image: 'mountains' },
                  { from: 'Mumbai', to: 'Goa', price: '950', image: 'beach' },
                  { from: 'Bangalore', to: 'Mysuru', price: '400', image: 'palace' }
                ].map((route, i) => (
                  <motion.div
                    key={i}
                    whileHover={{ y: -5 }}
                    onClick={() => navigate(`/search?from=${route.from}&to=${route.to}&date=${dateParam}`)}
                    className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 overflow-hidden cursor-pointer group shadow-sm transition-all"
                  >
                    <div className="h-32 relative">
                      <img 
                        src={`https://picsum.photos/seed/${route.image}/400/200`} 
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                        alt={route.from}
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                      <div className="absolute bottom-3 left-4">
                        <p className="text-[8px] font-black text-red-500 uppercase tracking-widest">Starting ₹{route.price}</p>
                        <p className="text-sm font-bold text-white capitalize">{route.from} → {route.to}</p>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
