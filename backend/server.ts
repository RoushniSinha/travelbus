import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import Razorpay from 'razorpay';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { User } from './models/User';
import { Bus } from './models/Bus';
import { Route } from './models/Route';
import { Booking } from './models/Booking';
import { Coupon } from './models/Coupon';
import { SeatLock } from './models/SeatLock';
import { Story } from './models/Story';
import { ForumPost, ForumReply } from './models/Forum';
import { Review } from './models/Review';
import { Notification } from './models/Notification';
import { sendBookingConfirmationEmail, sendCancellationEmail } from './utils/email';
import { sendBookingConfirmationSMS, sendVerificationSMS } from './utils/sms';
import { seedAdmin } from './seedAdmin';
import { seedBuses } from './seedBuses';
import { v2 as cloudinary } from 'cloudinary';
import multer from 'multer';

dotenv.config();

// Cloudinary Config
if (process.env.CLOUDINARY_URL) {
  cloudinary.config({
    cloudinary_url: process.env.CLOUDINARY_URL,
    secure: true
  });
} else {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true
  });
}

// Multer Config for memory storage
const upload = multer({ storage: multer.memoryStorage() });

async function createServer() {
  const app = express();
  const PORT = 3000;

  // Trust proxy - required for express-rate-limit to work correctly behind proxies (like Cloud Run/Nginx)
  app.set('trust proxy', 1);

  // MongoDB Connection
  const MONGODB_URI = process.env.MONGODB_URI;
  
  // Disable buffering so we fail fast if the connection is down
  mongoose.set('bufferCommands', false);

  // Only connect if not already connected
  const connectDB = async () => {
    if (mongoose.connection.readyState >= 1) return;
    
    if (!MONGODB_URI) {
      console.warn('⚠️ MONGODB_URI is missing in environment variables. MongoDB features will not work.');
      return;
    }
    try {
      await mongoose.connect(MONGODB_URI, {
        serverSelectionTimeoutMS: 5000,
      });
      console.log('✅ Connected to MongoDB Atlas');
      await seedAdmin();
      await seedBuses();
    } catch (err: any) {
      console.error('❌ MongoDB Connection Error:', err.message);
    }
  };

  // Connect in background for local dev/persistent environments
  if (process.env.NODE_ENV !== 'production' || !process.env.VERCEL) {
    connectDB();
  }

  // Razorpay Instance
  const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID || '',
    key_secret: process.env.RAZORPAY_KEY_SECRET || ''
  });

  // Basic security middleware
  app.use(helmet({
    contentSecurityPolicy: false, // Disable for development to allow Vite HMR and external assets
  }));
  app.use(cors());
  app.use(express.json());

  // Rate limiting
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 1000, // limit each IP to 1000 requests per windowMs
    standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
    legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  });
  app.use('/api/', limiter);

  // Middleware to check MongoDB connection for API routes
  app.use('/api/', (req, res, next) => {
    if (req.path === '/health') return next();
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({ error: 'Database connection is not established. Please check MONGODB_URI.' });
    }
    next();
  });

  // API Health Check
  app.get('/api/health', (req, res) => {
    res.json({ 
      status: 'ok', 
      timestamp: new Date().toISOString(), 
      version: '1.2.0',
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      dbName: mongoose.connection.db?.databaseName || 'none',
      env: process.env.NODE_ENV
    });
  });

  app.post('/api/verify-mobile', async (req, res) => {
    const { phone } = req.body;
    if (!phone) return res.status(400).json({ error: 'Phone number is required' });

    console.log(`🔍 Verifying mobile: ${phone}`);
    const result = await sendVerificationSMS(phone);
    if (result.success) {
      res.json({ success: true, message: 'Verification SMS sent' });
    } else {
      console.error(`❌ Verification SMS failed for ${phone}:`, result.error);
      res.status(400).json({ 
        success: false, 
        error: result.error, 
        code: result.code 
      });
    }
  });

  // --- BUSES & ROUTES ---
  
  // API routes FIRST
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'TravelBus API is running' });
  });

  // Search Buses
  app.get('/api/buses/search', async (req, res) => {
    const { from, to, date, type, minPrice, maxPrice, sortBy } = req.query;

    try {
      let query: any = { isActive: true };
      
      // If no date, use today
      const searchDate = date ? new Date(date as string) : new Date();
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      if (searchDate < today && date) {
        return res.status(400).json({ error: 'Cannot search for past dates' });
      }

      const dayOfWeek = searchDate.getDay();
      
      console.log(`🔎 Searching: From=${from || 'Any'}, To=${to || 'Any'}, Date=${searchDate.toISOString().split('T')[0]}, Day=${dayOfWeek}`);

      if (from && (from as string).trim() !== '') {
        query.fromCity = { $regex: new RegExp(`^${(from as string).trim()}$`, 'i') };
      }
      if (to && (to as string).trim() !== '') {
        query.toCity = { $regex: new RegExp(`^${(to as string).trim()}$`, 'i') };
      }
      
      query.daysOfWeek = dayOfWeek;

      if (minPrice || maxPrice) {
        query.basePrice = {};
        if (minPrice) query.basePrice.$gte = Number(minPrice);
        if (maxPrice) query.basePrice.$lte = Number(maxPrice);
      }

      let routes = await Route.find(query).populate('busId').limit(150);

      // Filter by bus type if provided
      if (type) {
        routes = routes.filter((r: any) => r.busId?.busType?.toLowerCase().includes((type as string).toLowerCase()));
      }

      // If search is for today, filter out buses that have already departed
      // BUT: Only filter if user specified a route. If browsing "All Cities", show all for that day.
      const searchDayTimestamp = new Date(searchDate).setHours(0,0,0,0);
      const todayDayTimestamp = new Date(today).setHours(0,0,0,0);

      if (searchDayTimestamp === todayDayTimestamp && (from || to)) {
        const now = new Date();
        const currentMinutes = now.getHours() * 60 + now.getMinutes();
        
        const countBeforeFilter = routes.length;
        routes = routes.filter((r: any) => {
          if (!r.departureTime) return false;
          const [hours, minutes] = r.departureTime.split(':').map(Number);
          const departureMinutes = hours * 60 + minutes;
          return departureMinutes > (currentMinutes + 15);
        });
        console.log(`🕒 Today's Filter: Removed ${countBeforeFilter - routes.length} departed buses. Remaining: ${routes.length}`);
      }

      // FALLBACK: If no results for specific cities, show broad day search
      if (routes.length === 0 && (from || to)) {
        console.log('🔄 No specific match, falling back to broad day search...');
        routes = await Route.find({ isActive: true, daysOfWeek: dayOfWeek }).populate('busId').limit(20);
      }

      // Sort
      if (sortBy === 'price_low' || sortBy === 'price-low') {
        routes.sort((a: any, b: any) => a.basePrice - b.basePrice);
      } else if (sortBy === 'price_high' || sortBy === 'price-high') {
        routes.sort((a: any, b: any) => b.basePrice - a.basePrice);
      } else if (sortBy === 'rating') {
        routes.sort((a: any, b: any) => b.busId.eliteScore - a.busId.eliteScore);
      }

      res.json({ 
        success: true, 
        routes,
        dbConnected: mongoose.connection.readyState === 1,
        totalInDb: await Route.countDocuments()
      });
    } catch (error: any) {
      console.error('❌ Bus Search Error:', error.message);
      res.status(500).json({ error: 'Failed to search buses' });
    }
  });

  // Admin Bus Routes
  app.get('/api/admin/buses', async (req, res) => {
    try {
      const buses = await Bus.find().sort({ createdAt: -1 });
      res.json({ success: true, buses });
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch buses' });
    }
  });

  app.post('/api/admin/buses', async (req, res) => {
    try {
      const busData = {
        busNumber: req.body.busNumber,
        operatorName: req.body.operatorName || 'TravelBus Express',
        busType: req.body.busType,
        totalSeats: req.body.totalSeats || 40,
        amenities: req.body.amenities || ['AC', 'Wifi'],
        isActive: req.body.isActive !== undefined ? req.body.isActive : true
      };
      
      const bus = new Bus(busData);
      await bus.save();
      
      // Create associated route
      if (req.body.fromCity && req.body.toCity) {
        const route = new Route({
          busId: bus._id,
          fromCity: req.body.fromCity,
          toCity: req.body.toCity,
          departureTime: req.body.departureTime || '10:00',
          arrivalTime: req.body.arrivalTime || '14:00',
          basePrice: req.body.price || 500,
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6], // All days
          duration: '4h 00m',
          isActive: true
        });
        await route.save();
      }

      res.json({ success: true, bus });
    } catch (error: any) {
      console.error('❌ Admin Bus Create Error:', error.message);
      res.status(500).json({ error: 'Failed to create bus' });
    }
  });

  app.put('/api/admin/buses/:id', async (req, res) => {
    try {
      const bus = await Bus.findByIdAndUpdate(req.params.id, req.body, { new: true });
      
      // Update associated route if cities changed
      if (req.body.fromCity || req.body.toCity) {
        await Route.findOneAndUpdate(
          { busId: req.params.id },
          { 
            fromCity: req.body.fromCity,
            toCity: req.body.toCity,
            departureTime: req.body.departureTime,
            arrivalTime: req.body.arrivalTime,
            basePrice: req.body.price
          }
        );
      }

      res.json({ success: true, bus });
    } catch (error) {
      res.status(500).json({ error: 'Failed to update bus' });
    }
  });

  app.delete('/api/admin/buses/:id', async (req, res) => {
    try {
      await Bus.findByIdAndDelete(req.params.id);
      await Route.deleteMany({ busId: req.params.id });
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: 'Failed to delete bus' });
    }
  });

  // Get Bus Details
  app.get('/api/buses/:id', async (req, res) => {
    try {
      const bus = await Bus.findById(req.params.id);
      if (!bus) return res.status(404).json({ error: 'Bus not found' });
      res.json({ success: true, bus });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to fetch bus details' });
    }
  });

  // Get Route Details
  app.get('/api/routes/:id', async (req, res) => {
    try {
      const route = await Route.findById(req.params.id).populate('busId');
      if (!route) return res.status(404).json({ error: 'Route not found' });
      res.json({ success: true, route });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to fetch route details' });
    }
  });

  // Get Seats for a Bus/Route on a specific date
  app.get('/api/buses/:busId/routes/:routeId/seats', async (req, res) => {
    const { date } = req.query;
    const { busId, routeId } = req.params;

    if (!date) return res.status(400).json({ error: 'Date is required' });

    try {
      // Find all confirmed bookings for this bus/route/date
      const bookings = await Booking.find({
        busId,
        routeId,
        travelDate: date as string,
        'payment.status': 'Paid',
        status: { $ne: 'Cancelled' }
      });

      const bookedSeats = bookings.flatMap(b => b.seats);

      // Find all active locks
      const locks = await SeatLock.find({
        busId,
        routeId,
        travelDate: date as string
      });

      const lockedSeats = locks.map(l => ({
        seatNumber: l.seatNumber,
        uid: l.uid
      }));

      res.json({ success: true, bookedSeats, lockedSeats });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to fetch seats' });
    }
  });

  // Lock a seat (10 minutes)
  app.post('/api/buses/:busId/routes/:routeId/seats/lock', async (req, res) => {
    const { busId, routeId } = req.params;
    const { seatNumber, travelDate, uid } = req.body;

    if (!seatNumber || !travelDate || !uid) {
      return res.status(400).json({ error: 'Seat number, travel date, and UID are required' });
    }

    try {
      // Check if already booked
      const isBooked = await Booking.findOne({
        busId,
        routeId,
        travelDate,
        seats: seatNumber,
        'payment.status': 'Paid',
        status: { $ne: 'Cancelled' }
      });

      if (isBooked) return res.status(400).json({ error: 'Seat already booked' });

      // Try to create a lock (atomic due to unique index)
      const lock = new SeatLock({
        busId,
        routeId,
        travelDate,
        seatNumber,
        uid
      });

      await lock.save();
      res.json({ success: true, message: 'Seat locked for 10 minutes' });
    } catch (error: any) {
      if (error.code === 11000) {
        return res.status(400).json({ error: 'Seat is already held by someone else' });
      }
      res.status(500).json({ error: 'Failed to lock seat' });
    }
  });

  // Unlock a seat
  app.delete('/api/buses/:busId/routes/:routeId/seats/unlock', async (req, res) => {
    const { busId, routeId } = req.params;
    const { seatNumber, travelDate, uid } = req.body;

    try {
      await SeatLock.deleteOne({
        busId,
        routeId,
        travelDate,
        seatNumber,
        uid
      });
      res.json({ success: true, message: 'Seat unlocked' });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to unlock seat' });
    }
  });

  // --- COUPONS ---

  app.get('/api/coupons', async (req, res) => {
    try {
      const coupons = await Coupon.find({ isActive: true, expiryDate: { $gt: new Date() } });
      res.json({ success: true, coupons });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to fetch coupons' });
    }
  });

  app.get('/api/admin/coupons', async (req, res) => {
    try {
      const coupons = await Coupon.find().sort({ createdAt: -1 });
      res.json({ success: true, coupons });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to fetch admin coupons' });
    }
  });

  app.post('/api/admin/coupons', async (req, res) => {
    try {
      const coupon = new Coupon(req.body);
      await coupon.save();
      res.json({ success: true, coupon });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to create coupon' });
    }
  });

  app.patch('/api/admin/coupons/:id', async (req, res) => {
    try {
      const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, { new: true });
      res.json({ success: true, coupon });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to update coupon' });
    }
  });

  app.delete('/api/admin/coupons/:id', async (req, res) => {
    try {
      await Coupon.findByIdAndDelete(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to delete coupon' });
    }
  });

  app.post('/api/coupons/validate', async (req, res) => {
    const { code, amount } = req.body;

    try {
      const coupon = await Coupon.findOne({ code, isActive: true, expiryDate: { $gt: new Date() } });
      if (!coupon) return res.status(404).json({ error: 'Invalid or expired coupon' });

      if (amount < coupon.minOrderValue) {
        return res.status(400).json({ error: `Minimum order value for this coupon is ₹${coupon.minOrderValue}` });
      }

      let discount = 0;
      if (coupon.discountType === 'Percentage') {
        discount = (amount * coupon.discountValue) / 100;
        if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
      } else {
        discount = coupon.discountValue;
      }

      res.json({ success: true, discount, couponId: coupon._id });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to validate coupon' });
    }
  });

  // --- REVIEWS ---

  // Get reviews for a bus
  app.get('/api/reviews/bus/:busId', async (req, res) => {
    try {
      const reviews = await Review.find({ busId: req.params.busId, isApproved: true }).sort({ createdAt: -1 });
      res.json({ success: true, reviews });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to fetch reviews' });
    }
  });

  // Submit a review
  app.post('/api/reviews', async (req, res) => {
    const { busId, bookingId, punctuality, cleanliness, amenities, reviewText, photos, uid, authorName } = req.body;
    try {
      const p = parseFloat(String(punctuality));
      const c = parseFloat(String(cleanliness));
      const a = parseFloat(String(amenities));
      const eliteScore = parseFloat(((p * 0.5) + (c * 0.3) + (a * 0.2)).toFixed(1));

      const review = new Review({
        busId,
        bookingId,
        uid,
        authorName,
        punctuality: p,
        cleanliness: c,
        amenities: a,
        eliteScore,
        reviewText,
        photos,
        isApproved: false
      });

      await review.save();
      res.json({ success: true, review });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to submit review', details: error.message });
    }
  });

  // Admin: Get all reviews
  app.get('/api/admin/reviews', async (req, res) => {
    try {
      const reviews = await Review.find().sort({ createdAt: -1 });
      res.json({ success: true, reviews });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to fetch admin reviews' });
    }
  });

  // Admin: Approve review
  app.patch('/api/admin/reviews/:id/approve', async (req, res) => {
    try {
      const review = await Review.findByIdAndUpdate(req.params.id, { isApproved: true }, { new: true });
      res.json({ success: true, review });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to approve review' });
    }
  });

  // Admin: Delete review
  app.delete('/api/admin/reviews/:id', async (req, res) => {
    try {
      await Review.findByIdAndDelete(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to delete review' });
    }
  });

  // Admin: Seed sample reviews
  app.post('/api/admin/reviews/seed', async (req, res) => {
    try {
      const buses = await Bus.find().limit(5);
      const bookings = await Booking.find().limit(5);
      if (buses.length === 0 || bookings.length === 0) {
        return res.status(400).json({ error: 'Need buses and bookings to seed reviews' });
      }

      const sampleReviews = [
        { 
          busId: buses[0]._id, 
          bookingId: bookings[0]._id, 
          uid: 'seed_user_1', 
          authorName: 'John Doe',
          punctuality: 5, cleanliness: 4, amenities: 5,
          eliteScore: 4.7,
          reviewText: 'Excellent service! The bus was on time and very clean.',
          isApproved: true
        },
        { 
          busId: buses[1]._id, 
          bookingId: bookings[1]._id, 
          uid: 'seed_user_2', 
          authorName: 'Jane Smith',
          punctuality: 4, cleanliness: 5, amenities: 4,
          eliteScore: 4.3,
          reviewText: 'Very comfortable journey. Highly recommended.',
          isApproved: true
        }
      ];

      await Review.insertMany(sampleReviews);
      res.json({ success: true, message: 'Sample reviews seeded' });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to seed reviews', details: error.message });
    }
  });

  // --- STORIES ---

  app.get('/api/stories', async (req, res) => {
    try {
      const stories = await Story.find({ isApproved: true }).sort({ createdAt: -1 });
      res.json({ success: true, stories });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to fetch stories' });
    }
  });

  app.post('/api/stories', async (req, res) => {
    try {
      const story = new Story({ ...req.body, isApproved: false });
      await story.save();
      res.json({ success: true, story });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to create story' });
    }
  });

  app.get('/api/admin/stories', async (req, res) => {
    try {
      const stories = await Story.find().sort({ createdAt: -1 });
      res.json({ success: true, stories });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to fetch admin stories' });
    }
  });

  app.patch('/api/admin/stories/:id/approve', async (req, res) => {
    const { isApproved } = req.body;
    try {
      const story = await Story.findByIdAndUpdate(req.params.id, { isApproved }, { new: true });
      res.json({ success: true, story });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to update story status' });
    }
  });

  app.delete('/api/admin/stories/:id', async (req, res) => {
    try {
      await Story.findByIdAndDelete(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to delete story' });
    }
  });

  // Image Upload Endpoint
  app.post('/api/upload', upload.single('image'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No image file provided' });
      }

      // Convert buffer to base64
      const b64 = Buffer.from(req.file.buffer).toString('base64');
      const dataURI = "data:" + req.file.mimetype + ";base64," + b64;
      
      const result = await cloudinary.uploader.upload(dataURI, {
        resource_type: 'auto',
        folder: 'travel_stories'
      });

      res.json({ success: true, url: result.secure_url });
    } catch (error: any) {
      console.error('❌ Upload Error:', error.message);
      res.status(500).json({ error: 'Failed to upload image' });
    }
  });

  // --- FORUM ---

  app.get('/api/forum/posts', async (req, res) => {
    try {
      const posts = await ForumPost.find({ isRemoved: false }).sort({ createdAt: -1 });
      res.json({ success: true, posts });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to fetch forum posts' });
    }
  });

  app.post('/api/forum/posts', async (req, res) => {
    try {
      const post = new ForumPost(req.body);
      await post.save();
      res.json({ success: true, post });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to create forum post' });
    }
  });

  app.get('/api/forum/posts/:id', async (req, res) => {
    try {
      const post = await ForumPost.findById(req.params.id);
      if (!post) return res.status(404).json({ error: 'Post not found' });
      
      // Increment views
      post.views += 1;
      await post.save();

      const replies = await ForumReply.find({ postId: req.params.id }).sort({ createdAt: 1 });
      res.json({ success: true, post, replies });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to fetch post details' });
    }
  });

  app.post('/api/forum/posts/:id/replies', async (req, res) => {
    try {
      const reply = new ForumReply({ ...req.body, postId: req.params.id });
      await reply.save();

      // Update replies count in post
      await ForumPost.findByIdAndUpdate(req.params.id, { $inc: { repliesCount: 1 } });

      res.json({ success: true, reply });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to add reply' });
    }
  });

  app.patch('/api/forum/posts/:id/upvote', async (req, res) => {
    const { userId } = req.body;
    try {
      const post = await ForumPost.findById(req.params.id);
      if (!post) return res.status(404).json({ error: 'Post not found' });

      const index = post.upvotes.indexOf(userId);
      if (index === -1) {
        post.upvotes.push(userId);
      } else {
        post.upvotes.splice(index, 1);
      }

      await post.save();
      res.json({ success: true, upvotes: post.upvotes });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to upvote post' });
    }
  });

  app.patch('/api/forum/replies/:id/upvote', async (req, res) => {
    const { userId } = req.body;
    try {
      const reply = await ForumReply.findById(req.params.id);
      if (!reply) return res.status(404).json({ error: 'Reply not found' });

      const index = reply.upvotes.indexOf(userId);
      if (index === -1) {
        reply.upvotes.push(userId);
      } else {
        reply.upvotes.splice(index, 1);
      }

      await reply.save();
      res.json({ success: true, upvotes: reply.upvotes });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to upvote reply' });
    }
  });

  app.get('/api/forum/top-contributors', async (req, res) => {
    try {
      // Aggregate posts count per user
      const postCounts = await ForumPost.aggregate([
        { $group: { _id: "$authorId", name: { $first: "$authorName" }, count: { $sum: 1 } } }
      ]);

      // Aggregate replies count per user
      const replyCounts = await ForumReply.aggregate([
        { $group: { _id: "$authorId", name: { $first: "$authorName" }, count: { $sum: 1 } } }
      ]);

      // Combine counts
      const userMap: Record<string, { name: string, points: number }> = {};

      postCounts.forEach(item => {
        userMap[item._id] = { name: item.name, points: item.count * 10 }; // 10 points per post
      });

      replyCounts.forEach(item => {
        if (userMap[item._id]) {
          userMap[item._id].points += item.count * 5; // 5 points per reply
        } else {
          userMap[item._id] = { name: item.name, points: item.count * 5 };
        }
      });

      // Convert to array, sort, and format
      const contributors = Object.values(userMap)
        .sort((a, b) => b.points - a.points)
        .slice(0, 5)
        .map(u => ({
          name: u.name || 'Anonymous',
          points: u.points,
          initials: (u.name || 'A').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
        }));

      res.json({ success: true, contributors });
    } catch (error: any) {
      console.error('Error fetching contributors:', error);
      res.status(500).json({ error: 'Failed to fetch contributors' });
    }
  });

  // Admin: Delete Forum Post
  app.delete('/api/admin/forum/posts/:id', async (req, res) => {
    try {
      await ForumPost.findByIdAndDelete(req.params.id);
      await ForumReply.deleteMany({ postId: req.params.id });
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to delete post' });
    }
  });

  // Admin: Toggle Flag Forum Post
  app.patch('/api/admin/forum/posts/:id/toggle-flag', async (req, res) => {
    try {
      const post = await ForumPost.findById(req.params.id);
      if (!post) return res.status(404).json({ error: 'Post not found' });
      post.isFlagged = req.body.isFlagged;
      await post.save();
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to toggle flag' });
    }
  });

  // Initiate Booking (Create Razorpay Order and Pending Booking)
  app.post('/api/bookings/initiate', async (req, res) => {
    const { 
      busId, 
      routeId, 
      travelDate, 
      seats, 
      passengers, 
      contactInfo, 
      boardingPoint, 
      droppingPoint, 
      fare, 
      uid 
    } = req.body;

    if (!fare || !uid || !busId || !routeId || !seats || !passengers) {
      return res.status(400).json({ error: 'Missing required booking information' });
    }

    try {
      // 1. Generate a temporary PNR for the pending booking
      const tempPnr = 'PENDING-' + Math.random().toString(36).substring(2, 8).toUpperCase();

      // 2. Create a Pending Booking in MongoDB
      const booking = new Booking({
        pnr: tempPnr,
        uid,
        busId,
        routeId,
        travelDate,
        seats,
        passengers,
        contactInfo,
        boardingPoint,
        droppingPoint,
        fare,
        payment: {
          status: 'Pending'
        },
        status: 'Upcoming'
      });

      await booking.save();

      // 3. Create Razorpay Order
      const options = {
        amount: Math.round(fare.total * 100), // Razorpay expects amount in paise
        currency: 'INR',
        receipt: booking._id.toString(),
        notes: { uid, bookingId: booking._id.toString() }
      };

      const order = await razorpay.orders.create(options);

      // 4. Update booking with Razorpay Order ID
      booking.payment.orderId = order.id;
      await booking.save();

      res.json({ 
        success: true, 
        bookingId: booking._id, 
        razorpayOrderId: order.id, 
        amount: fare.total 
      });
    } catch (error: any) {
      console.error('❌ Booking Initiation Error:', error.message);
      res.status(500).json({ error: 'Failed to initiate booking', details: error.message });
    }
  });

  // Confirm Booking
  app.post('/api/bookings/confirm', async (req, res) => {
    const { 
      razorpay_order_id, 
      razorpay_payment_id, 
      razorpay_signature,
      bookingId 
    } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !bookingId) {
      return res.status(400).json({ error: 'Missing payment verification details' });
    }

    // Verify Signature
    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || '')
      .update(body.toString())
      .digest('hex');

    if (expectedSignature !== razorpay_signature) {
      return res.status(400).json({ success: false, message: 'Payment verification failed' });
    }

    try {
      // Find the pending booking
      const booking = await Booking.findById(bookingId);
      if (!booking) {
        return res.status(404).json({ error: 'Booking not found' });
      }

      // Generate Real PNR
      const pnr = 'TB' + Math.random().toString(36).substring(2, 8).toUpperCase();

      // Update Booking
      booking.pnr = pnr;
      booking.payment.paymentId = razorpay_payment_id;
      booking.payment.status = 'Paid';
      booking.payment.method = 'Razorpay';
      
      await booking.save();

      // Create Notification
      try {
        const notification = new Notification({
          uid: booking.uid,
          title: 'Payment Successful! 🎉',
          message: `Your booking for ${booking.travelDate} (PNR: ${pnr}) is confirmed. Ticket sent via Email & SMS.`,
          type: 'Booking',
          data: { bookingId: booking._id, pnr }
        });
        await notification.save();
      } catch (notifError) {
        console.error('⚠️ Failed to create notification:', notifError);
      }

      // Send Communication (Email & SMS)
      try {
        const bus = await Bus.findById(booking.busId);
        const route = await Route.findById(booking.routeId);
        const user = await User.findOne({ uid: booking.uid });
        
        if (bus && route) {
          // Use Profile email/phone if available, as per user requirement
          const recipientEmail = user?.email || booking.contactInfo.email;
          const recipientPhone = user?.phone || booking.contactInfo.phone;

          // Send Email if preferred
          if (!user || user.notificationPreferences?.email !== false) {
            console.log(`📧 Attempting to send ticket email to: ${recipientEmail}`);
            await sendBookingConfirmationEmail(recipientEmail, {
              pnr,
              passengerName: booking.passengers[0].name,
              from: route.fromCity,
              to: route.toCity,
              busName: bus.operatorName,
              busType: bus.busType,
              travelDate: booking.travelDate,
              seats: booking.seats,
              totalFare: booking.fare.total,
              boardingPoint: booking.boardingPoint
            });
          }

          // Send SMS if preferred
          if (!user || user.notificationPreferences?.sms !== false) {
            if (recipientPhone) {
              await sendBookingConfirmationSMS(recipientPhone, {
                pnr,
                from: route.fromCity,
                to: route.toCity,
                travelDate: booking.travelDate,
                seats: booking.seats,
                boardingPoint: booking.boardingPoint
              });
            } else {
              console.warn('⚠️ No phone number found in profile or booking. SMS not sent.');
            }
          }
        }
      } catch (commError) {
        console.error('⚠️ Failed to send booking communications:', commError);
      }

      // Remove locks for these seats
      await SeatLock.deleteMany({
        busId: booking.busId,
        routeId: booking.routeId,
        travelDate: booking.travelDate,
        seatNumber: { $in: booking.seats },
        uid: booking.uid
      });

      res.json({ success: true, pnr, bookingId: booking._id });
    } catch (error: any) {
      console.error('❌ Booking Confirmation Error:', error.message);
      res.status(500).json({ error: 'Failed to confirm booking' });
    }
  });

  // Get User Bookings
  app.get('/api/bookings', async (req, res) => {
    const { uid } = req.query;
    if (!uid) return res.status(400).json({ error: 'UID is required' });

    try {
      const bookings = await Booking.find({ uid })
        .populate('busId')
        .populate('routeId')
        .sort({ createdAt: -1 });
      res.json({ success: true, bookings });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to fetch bookings' });
    }
  });

  // Get Single Booking
  app.get('/api/bookings/:id', async (req, res) => {
    try {
      const booking = await Booking.findById(req.params.id)
        .populate('busId')
        .populate('routeId');
      if (!booking) return res.status(404).json({ error: 'Booking not found' });
      res.json({ success: true, booking });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to fetch booking' });
    }
  });

  // Cancel Booking
  app.post('/api/bookings/:id/cancel', async (req, res) => {
    try {
      const booking = await Booking.findById(req.params.id).populate('routeId');
      if (!booking) return res.status(404).json({ error: 'Booking not found' });

      if (booking.status === 'Cancelled') {
        return res.status(400).json({ error: 'Booking is already cancelled' });
      }

      // Check if travel date is in the future (optional but recommended)
      const travelDate = new Date(booking.travelDate);
      if (travelDate < new Date()) {
        return res.status(400).json({ error: 'Cannot cancel past bookings' });
      }

      booking.status = 'Cancelled';
      
      // Initiate Razorpay Refund if payment was successful and keys are configured
      if (booking.payment.status === 'Paid' && booking.payment.paymentId) {
        if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
          try {
            const refund = await razorpay.payments.refund(booking.payment.paymentId, {
              amount: Math.round(booking.fare.total * 100), // Full refund
              notes: { reason: 'User cancelled booking', bookingId: booking._id.toString() }
            });
            console.log(`✅ Razorpay Refund initiated for booking ${booking._id}: ${refund.id}`);
            booking.payment.status = 'Refunded';
          } catch (refundError: any) {
            console.error('❌ Razorpay Refund Error:', refundError.message);
            // We still proceed with cancellation but warn the user or mark for manual review
            booking.payment.status = 'Paid'; 
            console.warn(`Manual refund might be required for booking ${booking._id}`);
          }
        } else {
          console.warn('⚠️ Razorpay keys missing. Skipping automated refund but cancelling booking.');
          booking.payment.status = 'Paid';
        }
      } else {
        booking.payment.status = 'Cancelled';
      }

      await booking.save();

      // Send Cancellation Notification
      try {
        const notification = new Notification({
          uid: booking.uid,
          title: 'Booking Cancelled',
          message: `Your booking for ${booking.travelDate} (PNR: ${booking.pnr}) has been cancelled successfully.`,
          type: 'Booking',
          data: { bookingId: booking._id, pnr: booking.pnr }
        });
        await notification.save();
      } catch (notifError) {
        console.error('⚠️ Failed to create cancellation notification:', notifError);
      }

      // Send Cancellation Email
      try {
        const user = await User.findOne({ uid: booking.uid });
        if (user && user.email) {
          // Get the primary passenger name from the passengers array
          const primaryPassengerName = booking.passengers && booking.passengers.length > 0 
            ? booking.passengers[0].name 
            : (user.name || 'Traveler');

          await sendCancellationEmail(user.email, {
            pnr: booking.pnr,
            passengerName: primaryPassengerName,
            from: (booking.routeId as any)?.fromCity || 'Unknown',
            to: (booking.routeId as any)?.toCity || 'Unknown',
            travelDate: booking.travelDate,
            totalFare: booking.fare.total,
            refundStatus: booking.payment.status === 'Refunded' ? 'Initiated' : 'Manual Review / Not Applicable'
          });
          console.log(`📧 Cancellation email sent to ${user.email}`);
        }
      } catch (emailError) {
        console.error('⚠️ Failed to send cancellation email:', emailError);
      }

      res.json({ success: true, message: 'Booking cancelled successfully', booking });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to cancel booking' });
    }
  });

  // Check Email Registration (for Forgot Password)
  app.get('/api/auth/check-email', async (req, res) => {
    const { email } = req.query;
    if (!email) return res.status(400).json({ error: 'Email is required' });

    try {
      const user = await User.findOne({ email: new RegExp(`^${(email as string).trim()}$`, 'i') });
      res.json({ exists: !!user });
    } catch (error) {
      res.status(500).json({ error: 'Failed to check email' });
    }
  });

  // User Sync Endpoint (Sync Firebase User to MongoDB)
  app.post('/api/auth/sync', async (req, res) => {
    const { uid, email, name, phone, role } = req.body;

    if (!uid || !email) {
      return res.status(400).json({ error: 'UID and Email are required' });
    }

    try {
      const normalizedEmail = email.toLowerCase().trim();
      const user = await User.findOneAndUpdate(
        { uid },
        { uid, email: normalizedEmail, name, phone, role },
        { upsert: true, new: true }
      );
      res.json({ success: true, user });
    } catch (error: any) {
      console.error('❌ User Sync Error:', error.message);
      res.status(500).json({ error: 'Failed to sync user', details: error.message });
    }
  });

  // Update User Profile Endpoint
  app.patch('/api/users/profile', async (req, res) => {
    const { uid, name, phone, avatar, preferredLang, notificationPreferences } = req.body;

    if (!uid) {
      return res.status(400).json({ error: 'UID is required' });
    }

    try {
      const user = await User.findOneAndUpdate(
        { uid },
        { name, phone, avatar, preferredLang, notificationPreferences },
        { new: true }
      );
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      res.json({ success: true, user });
    } catch (error: any) {
      console.error('❌ Profile Update Error:', error.message);
      res.status(500).json({ error: 'Failed to update profile', details: error.message });
    }
  });

  // --- NOTIFICATIONS ---

  app.get('/api/notifications', async (req, res) => {
    const { uid } = req.query;
    console.log(`🔔 Fetching notifications for UID: ${uid}`);
    if (!uid) return res.status(400).json({ error: 'UID is required' });

    try {
      const notifications = await Notification.find({ 
        $or: [{ uid }, { uid: 'all' }] 
      }).sort({ createdAt: -1 }).limit(50);
      res.json({ success: true, notifications });
    } catch (error: any) {
      console.error('❌ Notification Fetch Error:', error.message);
      res.status(500).json({ error: 'Failed to fetch notifications' });
    }
  });

  app.post('/api/admin/notifications/send', async (req, res) => {
    const { title, message, type, targetType, userId } = req.body;
    
    if (!title || !message) {
      return res.status(400).json({ error: 'Title and message are required' });
    }

    try {
      const notification = new Notification({
        uid: targetType === 'all' ? 'all' : userId,
        title,
        message,
        type: type === 'info' ? 'System' : (type === 'success' ? 'Payment' : (type === 'warning' ? 'Promotion' : 'System')),
        isRead: false
      });
      await notification.save();
      res.json({ success: true, notification });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to send notification' });
    }
  });

  app.patch('/api/notifications/:id/read', async (req, res) => {
    try {
      await Notification.findByIdAndUpdate(req.params.id, { isRead: true });
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to mark notification as read' });
    }
  });

  app.delete('/api/notifications/:id', async (req, res) => {
    try {
      await Notification.findByIdAndDelete(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to delete notification' });
    }
  });

  app.patch('/api/notifications/read-all', async (req, res) => {
    const { uid } = req.body;
    if (!uid) return res.status(400).json({ error: 'UID is required' });

    try {
      await Notification.updateMany({ uid, isRead: false }, { isRead: true });
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to mark all notifications as read' });
    }
  });

  // --- ADMIN ENDPOINTS ---

  // Admin: Get Dashboard Stats
  app.get('/api/admin/stats', async (req, res) => {
    try {
      console.log('📊 Fetching admin stats...');
      const isConnected = mongoose.connection.readyState === 1;
      
      const [userCount, busCount, bookingCount, paidBookings, pendingStoryCount] = await Promise.all([
        User.countDocuments().catch(e => { console.error('Error counting users:', e); return 0; }),
        Bus.countDocuments().catch(e => { console.error('Error counting buses:', e); return 0; }),
        Booking.countDocuments().catch(e => { console.error('Error counting bookings:', e); return 0; }),
        Booking.find({ 'payment.status': 'Paid' }).catch(e => { console.error('Error fetching bookings for revenue:', e); return []; }),
        Story.countDocuments({ isApproved: false }).catch(e => { console.error('Error counting stories:', e); return 0; })
      ]);

      const totalRevenue = (paidBookings || []).reduce((sum, b) => {
        const fare = b.fare?.total || 0;
        return sum + fare;
      }, 0);

      // Calculate weekly chart data (last 7 days)
      const weeklyData = [];
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      
      for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        date.setHours(0, 0, 0, 0);
        
        const nextDay = new Date(date);
        nextDay.setDate(date.getDate() + 1);
        
        const dayBookings = (paidBookings || []).filter(b => {
          const bDate = new Date(b.createdAt);
          return bDate >= date && bDate < nextDay;
        });
        
        const dayRevenue = dayBookings.reduce((sum, b) => sum + (b.fare?.total || 0), 0);
        
        weeklyData.push({
          name: days[date.getDay()],
          revenue: dayRevenue,
          bookings: dayBookings.length,
          date: date.toISOString().split('T')[0]
        });
      }

      console.log('✅ Admin stats fetched successfully');
      res.json({
        success: true,
        dbConnected: isConnected,
        stats: {
          users: userCount,
          buses: busCount,
          bookings: bookingCount,
          revenue: totalRevenue,
          stories: pendingStoryCount,
          weekly: weeklyData
        }
      });
    } catch (error: any) {
      console.error('❌ Error in /api/admin/stats:', error.message);
      res.status(500).json({ success: false, error: 'Failed to fetch admin stats', details: error.message });
    }
  });

  // Admin: Get All Bookings
  app.get('/api/admin/bookings', async (req, res) => {
    try {
      console.log('📊 Fetching all bookings for admin...');
      const bookings = await Booking.find()
        .populate('busId')
        .populate('routeId')
        .sort({ createdAt: -1 });
      
      console.log(`✅ Fetched ${bookings.length} bookings`);
      res.json({ success: true, bookings });
    } catch (error: any) {
      console.error('❌ Error in /api/admin/bookings:', error.message);
      res.status(500).json({ success: false, error: 'Failed to fetch admin bookings', details: error.message });
    }
  });

  // Admin: Get All Users
  app.get('/api/admin/users', async (req, res) => {
    try {
      const users = await User.find().sort({ createdAt: -1 });
      res.json({ success: true, users });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to fetch admin users' });
    }
  });

  // Admin: Toggle User Status
  app.patch('/api/admin/users/:id/status', async (req, res) => {
    const { isActive } = req.body;
    try {
      const user = await User.findByIdAndUpdate(req.params.id, { isActive }, { new: true });
      res.json({ success: true, user });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to update user status' });
    }
  });

  // Admin: Change User Role
  app.patch('/api/admin/users/:id/role', async (req, res) => {
    const { role } = req.body;
    try {
      const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true });
      res.json({ success: true, user });
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to update user role' });
    }
  });

  // Admin: Process Refund
  app.post('/api/admin/refund', async (req, res) => {
    const { paymentId, amount, notes } = req.body;

    if (!paymentId) return res.status(400).json({ error: 'Payment ID is required' });

    try {
      const refund = await razorpay.payments.refund(paymentId, {
        amount: Math.round(amount * 100),
        notes: notes || { reason: 'Admin initiated refund' }
      });

      // Update booking status if we can find it by paymentId
      await Booking.findOneAndUpdate(
        { 'payment.paymentId': paymentId },
        { 'payment.status': 'Refunded', status: 'Cancelled' }
      );

      res.json({ success: true, refund });
    } catch (error: any) {
      console.error('❌ Admin Refund Error:', error.message);
      res.status(500).json({ error: 'Failed to process refund', details: error.message });
    }
  });

  // Admin: Send SMS Update (Twilio)
  app.post('/api/send-sms', async (req, res) => {
    const { to, message } = req.body;

    if (!to || !message) return res.status(400).json({ error: 'Recipient and message are required' });

    try {
      const client = (await import('twilio')).default(
        process.env.TWILIO_ACCOUNT_SID,
        process.env.TWILIO_AUTH_TOKEN
      );

      const sms = await client.messages.create({
        body: message,
        from: process.env.TWILIO_PHONE_NUMBER,
        to: to.startsWith('+') ? to : `+91${to}` // Default to India if no prefix
      });

      res.json({ success: true, sid: sms.sid });
    } catch (error: any) {
      console.error('❌ SMS Error:', error.message);
      res.status(500).json({ error: 'Failed to send SMS', details: error.message });
    }
  });

  // Razorpay Webhook
  app.post('/api/razorpay-webhook', async (req, res) => {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET || 'elite_secret_123';
    const signature = req.headers['x-razorpay-signature'] as string;

    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(JSON.stringify(req.body))
      .digest('hex');

    if (signature !== expectedSignature) {
      return res.status(400).json({ status: 'invalid signature' });
    }

    const event = req.body.event;
    const payload = req.body.payload;

    if (event === 'payment.captured') {
      const paymentId = payload.payment.entity.id;
      const orderId = payload.payment.entity.order_id;

      // Find booking and confirm if not already confirmed
      const booking = await Booking.findOne({ 'payment.orderId': orderId });
      if (booking && booking.payment.status !== 'Paid') {
        booking.payment.paymentId = paymentId;
        booking.payment.status = 'Paid';
        if (booking.pnr.startsWith('PENDING-')) {
          booking.pnr = 'TB' + Math.random().toString(36).substring(2, 8).toUpperCase();
        }
        await booking.save();
        console.log(`✅ Webhook: Confirmed booking ${booking._id}`);
      }
    }

    res.json({ status: 'ok' });
  });

  // Razorpay Create Order Endpoint
  app.post('/api/create-razorpay-order', async (req, res) => {
    const { amount, currency = 'INR' } = req.body;

    if (!amount) {
      return res.status(400).json({ error: 'Amount is required' });
    }

    try {
      const options = {
        amount: Math.round(amount * 100), // Razorpay expects amount in paise
        currency,
        receipt: `receipt_${Date.now()}`,
      };

      const order = await razorpay.orders.create(options);
      res.json({ success: true, order });
    } catch (error: any) {
      console.error('❌ Razorpay Error:', error.message);
      res.status(500).json({ error: 'Failed to create Razorpay order', details: error.message });
    }
  });

  // Razorpay Verify Signature Endpoint
  app.post('/api/verify-payment', async (req, res) => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || '')
      .update(body.toString())
      .digest('hex');

    if (expectedSignature === razorpay_signature) {
      res.json({ success: true, message: 'Payment verified successfully' });
    } else {
      res.status(400).json({ success: false, message: 'Invalid signature' });
    }
  });

  // Razorpay Refund Endpoint (Admin Only)
  app.post('/api/admin/refund', async (req, res) => {
    const { paymentId, amount, notes, adminUid } = req.body;

    if (!paymentId) {
      return res.status(400).json({ error: 'Payment ID is required' });
    }

    try {
      // Verify admin role in MongoDB
      const admin = await User.findOne({ uid: adminUid, role: 'admin' });
      if (!admin) {
        return res.status(403).json({ error: 'Unauthorized. Admin access required.' });
      }

      const refund = await razorpay.payments.refund(paymentId, {
        amount: amount ? Math.round(amount * 100) : undefined, // Partial refund if amount provided
        notes: notes || { reason: 'Admin initiated refund' }
      });
      
      console.log(`✅ Refund initiated: ${refund.id}`);
      res.json({ success: true, refund });
    } catch (error: any) {
      console.error('❌ Razorpay Refund Error:', error.message);
      res.status(500).json({ error: 'Failed to initiate refund', details: error.message });
    }
  });

  // Razorpay Webhook
  app.post('/api/razorpay-webhook', async (req, res) => {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET || 'travelbus_secret';
    const signature = req.headers['x-razorpay-signature'] as string;

    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(JSON.stringify(req.body))
      .digest('hex');

    if (expectedSignature === signature) {
      const event = req.body.event;
      console.log(`✅ Razorpay Webhook Event: ${event}`);
      
      if (event === 'payment.captured') {
        // Handle payment success logic here if needed (redundant if using verify-payment)
      }
      
      res.json({ status: 'ok' });
    } else {
      res.status(400).send('Invalid signature');
    }
  });

  // Twilio SMS Endpoint
  app.post('/api/send-sms', async (req, res) => {
    const { to, message } = req.body;

    if (!to || !message) {
      return res.status(400).json({ error: 'Phone number and message are required' });
    }

    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const fromNumber = process.env.TWILIO_PHONE_NUMBER;

    if (!accountSid || !authToken || !fromNumber) {
      console.warn('⚠️ Twilio credentials missing in environment variables');
      return res.status(500).json({ error: 'SMS service not configured on server' });
    }

    try {
      const { default: twilio } = await import('twilio');
      const client = twilio(accountSid, authToken);

      const result = await client.messages.create({
        body: message,
        from: fromNumber,
        to: to
      });

      console.log(`✅ SMS sent successfully: ${result.sid}`);
      res.json({ success: true, sid: result.sid });
    } catch (error: any) {
      console.error('❌ Twilio Error:', error.message);
      res.status(500).json({ error: 'Failed to send SMS', details: error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      root: path.join(process.cwd(), 'frontend'),
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  return { app, PORT, connectDB };
}

// For AI Studio / Local Dev
if (process.env.NODE_ENV !== 'production' || !process.env.VERCEL) {
  createServer().then(({ app, PORT }) => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`✅ TravelBus Server running on http://localhost:${PORT}`);
    });
  }).catch((err) => {
    console.error('❌ Failed to start server:', err);
  });
}

// For Vercel Serverless Functions
export default async (req: any, res: any) => {
  const { app, connectDB } = await createServer();
  await connectDB(); // Wait for DB connection in serverless environment
  return app(req, res);
};
