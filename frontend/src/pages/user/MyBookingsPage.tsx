import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Ticket, Calendar, MapPin, Bus, ChevronRight, Star, Clock, ShieldCheck, Map, MessageSquare, XCircle, ArrowRight } from 'lucide-react';
import { auth } from '../../firebase';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ReviewModal from '../../components/user/ReviewModal';
import { useNavigate, Link } from 'react-router-dom';
import { toast } from 'sonner';
import LiveTrackerCard from '../../components/user/LiveTrackerCard';

export default function MyBookingsPage() {
  const navigate = useNavigate();
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBooking, setSelectedBooking] = useState<any>(null);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'Upcoming' | 'Completed' | 'Cancelled'>('Upcoming');

  const [cancellingId, setCancellingId] = useState<string | null>(null);

  useEffect(() => {
    const fetchBookings = async (uid: string) => {
      try {
        const res = await fetch(`/api/bookings?uid=${uid}`);
        const data = await res.json();
        if (data.success) {
          setBookings(data.bookings);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };

    const unsubscribe = auth.onAuthStateChanged((user) => {
      if (user) {
        fetchBookings(user.uid);
      } else {
        setLoading(false);
        navigate('/login');
      }
    });

    return () => unsubscribe();
  }, [navigate]);

  const handleReviewClick = (booking: any) => {
    setSelectedBooking(booking);
    setIsReviewModalOpen(true);
  };

  const handleTrackLive = (booking: any) => {
    navigate(`/bus/${booking.busId._id}`, {
      state: {
        routeId: booking.routeId._id,
        travelDate: booking.travelDate
      }
    });
  };

  const handleCancel = async (id: string) => {
    if (!window.confirm("Are you sure you want to cancel this booking?")) return;
    setCancellingId(id);
    try {
      const res = await fetch(`/api/bookings/${id}/cancel`, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setBookings(prev => prev.map(b => b._id === id ? { ...b, ...data.booking } : b));
        toast.success("Booking cancelled successfully!", {
          description: "An email confirmation and refund details have been sent to you."
        });
      } else {
        toast.error(data.error || "Failed to cancel booking");
      }
    } catch (e: any) {
      console.error(e);
      toast.error("An error occurred during cancellation");
    } finally {
      setCancellingId(null);
    }
  };

  if (loading) return <LoadingSpinner />;

  const filteredBookings = bookings.filter(b => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const travelDate = new Date(b.travelDate);
    
    if (activeTab === 'Upcoming') {
      return b.status !== 'Cancelled' && 
             (b.payment.status === 'Paid' || b.payment.status === 'Pending') && 
             travelDate >= today;
    }
    if (activeTab === 'Completed') {
      return b.status !== 'Cancelled' && 
             b.payment.status === 'Paid' && 
             travelDate < today;
    }
    return b.status === 'Cancelled' || b.payment.status === 'Refunded';
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 py-12 transition-colors">
      <div className="max-w-7xl mx-auto px-4 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-8 space-y-12">
            <div className="flex flex-col md:flex-row justify-between items-center gap-8">
              <div className="space-y-2">
                <h1 className="text-4xl font-bold text-slate-900">My Bookings</h1>
                <p className="text-slate-500 font-medium">Manage your upcoming and past journeys</p>
              </div>
              <div className="flex bg-slate-100 p-1.5 rounded-2xl border border-slate-200 transition-colors">
                {(['Upcoming', 'Completed', 'Cancelled'] as const).map(tab => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`px-6 py-2.5 rounded-xl font-bold text-xs uppercase tracking-widest transition-all ${
                      activeTab === tab 
                        ? 'bg-red-600 text-white shadow-lg shadow-red-900/20' 
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {filteredBookings.length === 0 ? (
              <div className="text-center py-20 bg-white rounded-[40px] border border-dashed border-slate-200 space-y-6">
                <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto border border-slate-200">
                  <Bus className="w-10 h-10 text-slate-400" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-2xl font-bold text-slate-900">No {activeTab.toLowerCase()} bookings</h2>
                  <p className="text-slate-500">Your {activeTab.toLowerCase()} travel adventures will appear here.</p>
                </div>
                {activeTab === 'Upcoming' && (
                  <button 
                    onClick={() => navigate('/')}
                    className="bg-red-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-red-700 transition-all"
                  >
                    Book Your First Trip
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-8">
                {filteredBookings.map((booking) => (
                  <motion.div 
                    key={booking._id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white rounded-[32px] border border-slate-200 p-8 hover:border-red-600/30 transition-all group shadow-sm"
                  >
                    <div className="flex flex-col md:flex-row justify-between gap-8">
                      <div className="space-y-6 flex-1">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest border ${
                              booking.payment.status === 'Paid' ? 'bg-orange-50 text-orange-600 border-orange-200' : 'bg-red-50 text-red-600 border-red-200'
                            }`}>
                              {booking.payment.status}
                            </div>
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">PNR: {booking.pnr}</span>
                          </div>
                          <span className="text-sm font-bold text-slate-500 flex items-center gap-2">
                            <Calendar className="w-4 h-4" /> {new Date(booking.travelDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </span>
                        </div>
                        
                        <div className="flex items-center justify-between">
                          <div className="space-y-1">
                            <p className="text-2xl font-bold text-slate-900">{booking.routeId?.fromCity || 'Source'}</p>
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Departure</p>
                          </div>
                          <div className="flex-1 px-8 flex flex-col items-center gap-2">
                            <div className="w-full h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent relative">
                              <Bus className="w-5 h-5 text-red-600 absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-1" />
                            </div>
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Direct Route</span>
                          </div>
                          <div className="space-y-1 text-right">
                            <p className="text-2xl font-bold text-slate-900">{booking.routeId?.toCity || 'Destination'}</p>
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Arrival</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-6 pt-4 border-t border-slate-100">
                          <div className="flex items-center gap-2">
                            <Bus className="w-4 h-4 text-red-600" />
                            <span className="text-sm font-bold text-slate-600">{booking.busId.busType}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Clock className="w-4 h-4 text-red-600" />
                            <span className="text-sm font-bold text-slate-600">Seats: {booking.seats.join(', ')}</span>
                          </div>
                        </div>
                      </div>

                        <div className="md:w-64 flex flex-col gap-3">
                          <button 
                            onClick={() => {
                              const ticketContent = `
                                TRAVELBUS E-TICKET
                                PNR: ${booking.pnr}
                                From: ${booking.routeId?.fromCity || 'Unknown'}
                                To: ${booking.routeId?.toCity || 'Unknown'}
                                Date: ${new Date(booking.travelDate).toLocaleDateString()}
                                Bus: ${booking.busId?.operatorName || 'TravelBus'} (${booking.busId?.busType || 'Standard'})
                                Seats: ${booking.seats.join(', ')}
                                Total Paid: ₹${booking.fare.total}
                                Status: PAYMENT SUCCESSFUL
                              `.trim();
                              const blob = new Blob([ticketContent], { type: 'text/plain' });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = `Ticket_${booking.pnr}.txt`;
                              a.click();
                              URL.revokeObjectURL(url);
                              toast.success("Ticket downloaded successfully!");
                            }}
                            className="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold border border-slate-900 hover:bg-slate-800 transition-all flex items-center justify-center gap-2"
                          >
                            <Ticket className="w-5 h-5 text-red-500" /> Download Ticket
                          </button>
                          
                          {activeTab === 'Upcoming' && (
                          <>
                            <button 
                              onClick={() => handleTrackLive(booking)}
                              className="w-full bg-slate-50 text-slate-900 py-4 rounded-2xl font-bold border border-slate-200 hover:border-red-600 transition-all flex items-center justify-center gap-2"
                            >
                              <Map className="w-5 h-5 text-green-600" /> Track Live
                            </button>
                            <button 
                              onClick={() => handleCancel(booking._id)}
                              disabled={cancellingId === booking._id}
                              className="w-full bg-slate-50 text-red-600 py-4 rounded-2xl font-bold border border-slate-200 hover:bg-red-50 hover:border-red-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {cancellingId === booking._id ? 'Cancelling...' : 'Cancel Ticket'}
                            </button>
                          </>
                        )}
                        {activeTab === 'Completed' && (
                          <button 
                            onClick={() => handleReviewClick(booking)}
                            className="w-full bg-orange-50 text-orange-600 py-4 rounded-2xl font-bold border border-orange-200 hover:bg-orange-100 transition-all flex items-center justify-center gap-2"
                          >
                            <MessageSquare className="w-5 h-5" /> Rate Journey
                          </button>
                        )}
                        <Link 
                          to={`/booking/confirm`} 
                          state={{ bookingId: booking._id }}
                          className="w-full flex items-center justify-center gap-2 bg-slate-50 text-slate-500 py-4 rounded-2xl font-bold border border-slate-200 hover:text-slate-900 transition-all"
                        >
                          View Ticket <ChevronRight className="w-4 h-4" />
                        </Link>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>

          <aside className="lg:col-span-4 space-y-8 pt-20">
            <LiveTrackerCard />
            <div className="bg-white rounded-[32px] border border-slate-200 p-8 space-y-6 shadow-sm">
              <h3 className="font-bold text-slate-900">Safety Features</h3>
              <div className="space-y-4">
                {[
                  { icon: ShieldCheck, title: 'CCTV Secure', desc: 'Buses are equipped with 24/7 CCTV surveillance.' },
                  { icon: MapPin, title: 'GPS Tracking', desc: 'Real-time location sharing for all journeys.' },
                  { icon: Clock, title: 'Verified Staff', desc: 'Professional and background-verified drivers.' }
                ].map((f, i) => (
                  <div key={i} className="flex gap-4">
                    <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center shrink-0">
                      <f.icon className="w-4 h-4 text-red-600" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">{f.title}</h4>
                      <p className="text-[10px] text-slate-500 font-medium">{f.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>

      {isReviewModalOpen && selectedBooking && (
        <ReviewModal 
          isOpen={isReviewModalOpen}
          onClose={() => setIsReviewModalOpen(false)}
          booking={selectedBooking}
          onSubmit={() => {
            // Refresh bookings or show success
          }}
        />
      )}
    </div>
  );
}
