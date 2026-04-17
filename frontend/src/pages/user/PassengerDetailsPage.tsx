import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { User, Phone, Mail, ArrowRight, ArrowLeft, Ticket, ShieldCheck, MapPin, Clock, Lock } from 'lucide-react';
import { motion } from 'motion/react';
import { auth, db } from '../../firebase';
import { doc, getDoc } from 'firebase/firestore';

declare global {
  interface Window {
    Razorpay: any;
  }
}

import { toast } from 'sonner';

export default function PassengerDetailsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { bus, selectedSeats, routeId, travelDate, timeLeft: initialTimeLeft } = location.state || {};
  const [route, setRoute] = useState<any>(null);
  const [passengers, setPassengers] = useState<any[]>([]);
  const [contactInfo, setContactInfo] = useState({
    email: auth.currentUser?.email || '',
    phone: ''
  });
  const [boardingPoint, setBoardingPoint] = useState('');
  const [droppingPoint, setDroppingPoint] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [discount, setDiscount] = useState(0);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);
  const [availableCoupons, setAvailableCoupons] = useState<any[]>([]);
  const [timeLeft, setTimeLeft] = useState(initialTimeLeft || 600);
  const [errors, setErrors] = useState<any>({});
  const [isVerifying, setIsVerifying] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [userProfile, setUserProfile] = useState<any>(null);

  useEffect(() => {
    if (!bus || !selectedSeats || !routeId) {
      navigate('/');
      return;
    }

    const fetchUserProfile = async () => {
      if (auth.currentUser) {
        try {
          const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
          if (userDoc.exists()) {
            const data = userDoc.data();
            setUserProfile(data);
            setContactInfo({
              email: data.email || auth.currentUser.email || '',
              phone: data.phone || ''
            });
            if (data.phone) {
              setIsVerified(true);
            }
          }
        } catch (e) {
          console.error("Error fetching profile:", e);
        }
      }
    };
    fetchUserProfile();

    const fetchRoute = async () => {
      try {
        const res = await fetch(`/api/routes/${routeId}`);
        const data = await res.json();
        if (data.success) {
          setRoute(data.route);
          // Set default boarding and dropping points
          if (data.route.waypoints?.length >= 2) {
            setBoardingPoint(data.route.waypoints[0].city);
            setDroppingPoint(data.route.waypoints[data.route.waypoints.length - 1].city);
          }
        }
      } catch (e) {
        console.error("Error fetching route:", e);
      }
    };

    fetchRoute();
    
    const fetchCoupons = async () => {
      try {
        const res = await fetch('/api/coupons');
        const data = await res.json();
        if (data.success) {
          setAvailableCoupons(data.coupons);
        }
      } catch (e) {
        console.error("Error fetching coupons:", e);
      }
    };
    fetchCoupons();

    setPassengers(selectedSeats.map((seat: string) => ({
      seatNumber: seat,
      name: '',
      age: '',
      gender: 'Male'
    })));

    // Load Razorpay script
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    document.body.appendChild(script);

    return () => {
      document.body.removeChild(script);
    };
  }, [bus, selectedSeats, routeId, navigate]);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev: number) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handlePassengerChange = (index: number, field: string, value: any) => {
    const updated = [...passengers];
    updated[index][field] = value;
    setPassengers(updated);
  };

  const verifyMobile = async () => {
    if (!contactInfo.phone || !/^[6-9]\d{9}$/.test(contactInfo.phone)) {
      toast.error("Please enter a valid 10-digit Indian mobile number");
      return;
    }
    setIsVerifying(true);
    try {
      const res = await fetch('/api/verify-mobile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: contactInfo.phone })
      });
      const data = await res.json();
      if (data.success) {
        setIsVerified(true);
        toast.success("Verification SMS sent via Twilio!");
      } else {
        if (data.code === 21608) {
          toast.error("Number not verified in Twilio Console", {
            description: `Trial mode: you must verify +91${contactInfo.phone} at twilio.com first.`
          });
        } else {
          toast.error("SMS failed: " + data.error);
        }
      }
    } catch (e) {
      toast.error("Server connection failed");
    } finally {
      setIsVerifying(false);
    }
  };

  const validateCoupon = async () => {
    if (!couponCode) return;
    setIsValidatingCoupon(true);
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponCode, amount: selectedSeats.length * bus.price })
      });
      const data = await res.json();
      if (data.success) {
        setDiscount(data.discount);
      } else {
        alert(data.error || "Invalid coupon");
        setDiscount(0);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const [isInitiating, setIsInitiating] = useState(false);

  const handleProceed = async () => {
    // Robust Validation
    const newErrors: any = {};
    const nameRegex = /^[a-zA-Z\s]+$/;
    
    passengers.forEach((p, i) => {
      if (!p.name) newErrors[`p${i}_name`] = "Name is required";
      else if (!nameRegex.test(p.name)) newErrors[`p${i}_name`] = "Name must be alphabetic";
      
      if (!p.age) newErrors[`p${i}_age`] = "Age is required";
      else if (isNaN(p.age) || p.age <= 0 || p.age > 120) newErrors[`p${i}_age`] = "Invalid age";
    });

    if (!contactInfo.phone) newErrors.phone = "Phone is required";
    else if (!/^[6-9]\d{9}$/.test(contactInfo.phone)) newErrors.phone = "Invalid 10-digit Indian phone (starts with 6-9)";

    if (!contactInfo.email) newErrors.email = "Email is required";
    else if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(contactInfo.email)) newErrors.email = "Invalid email format";

    if (!boardingPoint) newErrors.boarding = "Required";
    if (!droppingPoint) newErrors.dropping = "Required";

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      alert("Please correct the errors before proceeding.");
      return;
    }

    setIsInitiating(true);
    try {
      if (!isVerified) {
        toast.error("Phone verification required", {
          description: "Please click 'Verify Mobile' to ensure your number can receive tickets via SMS before proceeding to payment."
        });
        setIsInitiating(false);
        return;
      }

      // 1. Verify mobile number (Trial Account Restriction Check)
      const verifyRes = await fetch('/api/verify-mobile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: contactInfo.phone })
      });
      const verifyData = await verifyRes.json();

      if (!verifyData.success) {
        if (verifyData.code === 21608) {
          toast.error("Unverified Phone Number", {
            description: "Twilio Trial limitation: Please verify +91" + contactInfo.phone + " in your Twilio console OR save a verified number to proceed."
          });
        } else {
          toast.error("SMS Check Failed", {
            description: verifyData.error || "Please save valid phone/email details to proceed."
          });
        }
        setIsInitiating(false);
        return;
      }

      toast.success("Mobile number verified via Twilio!");

      const fare = {
        base: selectedSeats.length * (bus.price || 0),
        tax: 30,
        discount: discount,
        total: (selectedSeats.length * (bus.price || 0)) + 30 - discount
      };

      const res = await fetch('/api/bookings/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          busId: bus._id || bus.id,
          routeId,
          travelDate,
          seats: selectedSeats,
          passengers,
          contactInfo,
          boardingPoint,
          droppingPoint,
          fare,
          uid: auth.currentUser?.uid
        })
      });

      const data = await res.json();
      if (data.success) {
        // Open Razorpay directly
        if (!window.Razorpay) {
          alert("Razorpay SDK not loaded. Please refresh the page.");
          setIsInitiating(false);
          return;
        }

        const options = {
          key: import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_placeholder',
          amount: Math.round(fare.total * 100),
          currency: 'INR',
          name: 'TravelBus',
          description: `${bus.fromCity || ''} → ${bus.toCity || ''}`,
          order_id: data.razorpayOrderId,
          handler: async (response: any) => {
            try {
              const confirmRes = await fetch('/api/bookings/confirm', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                  bookingId: data.bookingId
                })
              });

              const confirmData = await confirmRes.json();
              if (confirmData.success) {
                toast.success("Booking confirmed successfully!");
                navigate('/booking/confirm', { 
                  state: { 
                    bookingId: confirmData.bookingId, 
                    pnr: confirmData.pnr,
                    bus,
                    selectedSeats,
                    travelDate,
                    passengers,
                    fare
                  },
                  replace: true
                });
              } else {
                alert("Payment verification failed. Please contact support.");
              }
            } catch (error) {
              console.error("Confirmation error:", error);
              alert("An error occurred during confirmation.");
            }
          },
          prefill: {
            name: passengers[0]?.name || '',
            email: contactInfo.email,
            contact: `+91${contactInfo.phone}`
          },
          theme: {
            color: '#DC2626'
          },
          modal: {
            ondismiss: () => {
              setIsInitiating(false);
            }
          }
        };

        const rzp = new window.Razorpay(options);
        rzp.open();
      } else {
        alert(data.error || "Failed to initiate booking");
        setIsInitiating(false);
      }
    } catch (error) {
      console.error("Initiation error:", error);
      alert("An error occurred. Please try again.");
      setIsInitiating(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 py-12 transition-colors">
      <div className="max-w-4xl mx-auto px-4">
        <div className="flex flex-col gap-8">
          <div className="flex items-center justify-between">
            <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-slate-500 font-bold hover:text-red-600 transition-colors">
              <ArrowLeft className="w-5 h-5" /> Back to seat selection
            </button>
            <div className="bg-orange-50 text-orange-600 px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-2 border border-orange-200">
              <Clock className="w-4 h-4" /> Time left: {formatTime(timeLeft)}
            </div>
          </div>

          <div className="space-y-2">
            <h1 className="text-3xl font-bold text-slate-900">Passenger Details</h1>
            <p className="text-slate-500 text-sm">Please enter the details of all passengers</p>
          </div>

          <div className="flex flex-col lg:flex-row gap-8">
            <div className="flex-grow space-y-6">
              <section className="space-y-6">
                {passengers.map((p, i) => (
                  <div key={i} className="bg-white p-8 rounded-2xl border border-slate-200 shadow-xl space-y-6 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <User className="w-6 h-6 text-red-600" />
                        <h3 className="font-bold text-slate-900 text-lg">Passenger {i + 1}</h3>
                      </div>
                      <div className="bg-slate-100 border border-slate-200 text-slate-600 text-[10px] font-black px-3 py-1 rounded uppercase tracking-widest">
                        Seat {p.seatNumber}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <div className="space-y-2">
                        <label className="text-sm font-bold text-slate-500">Full Name</label>
                        <input 
                          type="text" 
                          value={p.name}
                          onChange={(e) => handlePassengerChange(i, 'name', e.target.value)}
                          placeholder="John Doe"
                          className={`w-full bg-white border ${errors[`p${i}_name`] ? 'border-red-500' : 'border-slate-200'} rounded-xl px-4 py-3 text-slate-900 focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all outline-none`}
                        />
                        {errors[`p${i}_name`] && <p className="text-[10px] text-red-500 font-bold mt-1">{errors[`p${i}_name`]}</p>}
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-bold text-slate-500">Age</label>
                        <input 
                          type="number" 
                          value={p.age}
                          onChange={(e) => handlePassengerChange(i, 'age', e.target.value)}
                          placeholder="25"
                          className={`w-full bg-white border ${errors[`p${i}_age`] ? 'border-red-500' : 'border-slate-200'} rounded-xl px-4 py-3 text-slate-900 focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all outline-none`}
                        />
                        {errors[`p${i}_age`] && <p className="text-[10px] text-red-500 font-bold mt-1">{errors[`p${i}_age`]}</p>}
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-bold text-slate-500">Gender</label>
                        <select 
                          value={p.gender}
                          onChange={(e) => handlePassengerChange(i, 'gender', e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-slate-900 focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all outline-none appearance-none"
                        >
                          <option>Male</option>
                          <option>Female</option>
                          <option>Other</option>
                          <option>Prefer not to say</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </section>

              <section className="bg-white p-8 rounded-2xl border border-slate-200 shadow-xl space-y-6 transition-colors">
                <div className="flex items-center gap-3">
                  <Phone className="w-6 h-6 text-red-600" />
                  <h3 className="font-bold text-slate-900 text-lg">Contact Details</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-500">Mobile Number</label>
                    <div className="flex flex-col gap-2">
                      <div className="flex">
                        <span className="bg-slate-50 border border-r-0 border-slate-200 rounded-l-xl px-4 py-3 text-slate-500 font-bold text-sm flex items-center">+91</span>
                        <input 
                          type="tel" 
                          value={contactInfo.phone}
                          onChange={(e) => {
                            setContactInfo({...contactInfo, phone: e.target.value});
                            setIsVerified(false);
                          }}
                          placeholder="9876543210"
                          maxLength={10}
                          className={`flex-1 bg-white border ${errors.phone ? 'border-red-500' : 'border-slate-200'} rounded-r-xl px-4 py-3 text-slate-900 focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all outline-none`}
                        />
                      </div>
                      <button 
                        onClick={verifyMobile}
                        disabled={isVerifying || isVerified}
                        className={`text-[10px] font-black uppercase tracking-widest py-2 rounded-lg border transition-all ${
                          isVerified 
                            ? 'bg-green-50 border-green-200 text-green-600' 
                            : 'bg-white border-slate-200 text-slate-600 hover:border-red-500 hover:text-red-500'
                        }`}
                      >
                        {isVerifying ? 'Checking Twilio Connection...' : isVerified ? '✓ Phone Verified in Profile' : 'Verify Mobile to Proceed'}
                      </button>
                    </div>
                    {!contactInfo.phone && (
                      <div className="bg-amber-50 border border-amber-200 p-3 rounded-xl">
                        <p className="text-[10px] text-amber-700 font-bold flex items-center gap-2">
                          <Lock className="w-3 h-3" /> Note: Please add/verify mobile details in your profile. Tickets will only be sent to your registered profile email and phone number.
                        </p>
                      </div>
                    )}
                    {errors.phone && <p className="text-[10px] text-red-500 font-bold mt-1">{errors.phone}</p>}
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-500">Email Address</label>
                    <div className="relative">
                      <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                      <input 
                        type="email" 
                        value={contactInfo.email}
                        onChange={(e) => setContactInfo({...contactInfo, email: e.target.value})}
                        placeholder="john@example.com"
                        className={`w-full bg-white border ${errors.email ? 'border-red-500' : 'border-slate-200'} rounded-xl pl-12 pr-4 py-3 text-slate-900 focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all outline-none`}
                      />
                    </div>
                    {errors.email && <p className="text-[10px] text-red-500 font-bold mt-1">{errors.email}</p>}
                  </div>
                </div>
              </section>

              <section className="bg-white p-8 rounded-2xl border border-slate-200 shadow-xl space-y-6 transition-colors">
                <div className="flex items-center gap-3">
                  <MapPin className="w-6 h-6 text-red-600" />
                  <h3 className="font-bold text-slate-900 text-lg">Boarding & Dropping Points</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-500">Boarding Point</label>
                    <select 
                      value={boardingPoint}
                      onChange={(e) => setBoardingPoint(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-slate-900 focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all outline-none appearance-none"
                    >
                      <option value="">Select Point</option>
                      {route?.waypoints?.filter((w: any) => w.type !== 'destination').map((w: any, idx: number) => (
                        <option key={idx} value={w.city}>{w.city} ({w.time})</option>
                      ))}
                      {!route?.waypoints && (
                        <>
                          <option>Main Bus Terminal (09:00 PM)</option>
                          <option>City Center Mall (09:30 PM)</option>
                          <option>Railway Station Gate 2 (10:00 PM)</option>
                        </>
                      )}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-bold text-slate-500">Dropping Point</label>
                    <select 
                      value={droppingPoint}
                      onChange={(e) => setDroppingPoint(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-slate-900 focus:ring-2 focus:ring-red-500 focus:border-red-500 transition-all outline-none appearance-none"
                    >
                      <option value="">Select Point</option>
                      {route?.waypoints?.filter((w: any) => w.type !== 'origin').map((w: any, idx: number) => (
                        <option key={idx} value={w.city}>{w.city} ({w.time})</option>
                      ))}
                      {!route?.waypoints && (
                        <>
                          <option>Central Drop-off (05:00 AM)</option>
                          <option>Airport Terminal 1 (05:30 AM)</option>
                          <option>Highway Junction (06:00 AM)</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>
              </section>
            </div>

            <div className="lg:w-96 space-y-6">
              <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-xl space-y-8 sticky top-24">
                <h3 className="text-xl font-bold text-slate-900">Fare Summary</h3>
                <div className="space-y-4">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500 font-medium">Base Fare ({selectedSeats.length} Seats)</span>
                    <span className="text-slate-900 font-bold">₹{selectedSeats.length * bus.price}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500 font-medium">Taxes & Fees</span>
                    <span className="text-slate-900 font-bold">₹{selectedSeats.length > 0 ? 30 : 0}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-sm text-green-600">
                      <span className="font-medium">Coupon Discount</span>
                      <span className="font-bold">-₹{discount}</span>
                    </div>
                  )}
                  <div className="border-t border-slate-100 pt-4 flex justify-between items-center">
                    <span className="text-slate-900 font-bold">Total Amount</span>
                    <span className="text-2xl font-bold text-red-600">
                      ₹{(selectedSeats.length * bus.price) + (selectedSeats.length > 0 ? 30 : 0) - discount}
                    </span>
                  </div>
                </div>

                <div className="space-y-4">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Available Coupons</label>
                  <div className="flex flex-wrap gap-2">
                    {availableCoupons.map((c: any) => (
                      <button 
                        key={c._id}
                        onClick={async () => {
                          setCouponCode(c.code);
                          setIsValidatingCoupon(true);
                          try {
                            const res = await fetch('/api/coupons/validate', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ code: c.code, amount: selectedSeats.length * bus.price })
                            });
                            const data = await res.json();
                            if (data.success) {
                              setDiscount(data.discount);
                              toast.success(`Coupon ${c.code} applied!`);
                            } else {
                              toast.error(data.error || "Invalid coupon");
                              setDiscount(0);
                            }
                          } catch (e) {
                            console.error(e);
                          } finally {
                            setIsValidatingCoupon(false);
                          }
                        }}
                        className={`px-3 py-1.5 rounded-lg text-[10px] font-black border transition-all ${
                          couponCode === c.code 
                            ? 'bg-red-600 border-red-600 text-white' 
                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-red-500'
                        }`}
                      >
                        {c.code}
                      </button>
                    ))}
                    {availableCoupons.length === 0 && <p className="text-[10px] text-slate-400 italic">No coupons available</p>}
                  </div>
                  
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="CODE100"
                      className="flex-grow bg-white border border-slate-200 rounded-xl px-4 py-2 text-sm font-bold text-slate-900 focus:ring-2 focus:ring-red-500 outline-none"
                    />
                    <button 
                      onClick={validateCoupon}
                      disabled={isValidatingCoupon || !couponCode}
                      className="border border-red-500 text-red-500 px-4 py-2 rounded-xl text-sm font-bold hover:bg-red-500 hover:text-white transition-colors disabled:opacity-50"
                    >
                      Apply
                    </button>
                  </div>
                </div>

                <button 
                  onClick={handleProceed}
                  disabled={isInitiating}
                  className="w-full bg-red-600 text-white py-4 rounded-xl font-bold hover:bg-red-700 transition-all flex items-center justify-center gap-2 shadow-lg shadow-red-900/10 disabled:opacity-50"
                >
                  {isInitiating ? 'Processing...' : 'Proceed to Payment'} <ArrowRight className="w-5 h-5" />
                </button>
              </div>

              <div className="bg-blue-50 border border-blue-100 p-6 rounded-2xl flex flex-col gap-4 transition-colors">
                <div className="flex gap-4">
                  <ShieldCheck className="w-6 h-6 text-blue-500 flex-shrink-0" />
                  <p className="text-[11px] text-blue-600 leading-relaxed font-medium">
                    Your booking is secured with 256-bit encryption. We never store your card details.
                  </p>
                </div>
                
                <div className="pt-4 border-t border-blue-200 space-y-3">
                  <p className="text-[10px] font-black text-blue-800 uppercase tracking-widest">Test Credentials</p>
                  <div className="grid grid-cols-1 gap-2">
                    <div className="bg-white/50 p-3 rounded-xl border border-blue-200">
                      <p className="text-[10px] text-blue-600 font-bold">Card Payment</p>
                      <p className="text-xs font-mono text-blue-900">4111 1111 1111 1111</p>
                      <p className="text-[10px] text-blue-500">CVV: 123 | Expiry: Any future date</p>
                    </div>
                    <div className="bg-white/50 p-3 rounded-xl border border-blue-200">
                      <p className="text-[10px] text-blue-600 font-bold">Netbanking / UPI</p>
                      <p className="text-xs text-blue-900">Select any bank → Success</p>
                      <p className="text-xs text-blue-900">UPI ID: success@razorpay</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
