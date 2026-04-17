# TravelBus Elite — Project Documentation

TravelBus Elite is a premium, full-stack bus reservation and travel community platform. It combines a high-performance booking engine with social features like travel stories and discussion forums.

## 1. System Architecture
The application follows a **Containerized Monolith** architecture:
- **Integrated Stack**: The Node.js/Express backend serves the production-built React frontend as static assets.
- **Unified Deployment**: Both layers run in a single container, ensuring seamless communication and simplified infrastructure management.
- **Databases**: 
    - **MongoDB Atlas**: Primary storage for Buses, Routes, Bookings, and Community content.
    - **Firebase Firestore**: Storage for User Roles and Authentication metadata.

## 2. Technology Stack
| Layer | Technology |
| :--- | :--- |
| **Frontend** | React, Tailwind CSS v4, Motion, Lucide Icons, Leaflet Maps |
| **Backend** | Node.js, Express, TypeScript, Mongoose |
| **Auth** | Firebase Authentication (Google OAuth) |
| **Payments** | Razorpay (UPI, Cards, NetBanking) |
| **Email** | Resend (Automated Transactional Emails) |
| **SMS** | Twilio (Travel Alerts & PNR updates) |
| **AI** | Google Gemini API (Content moderation & Travel assistance) |
| **Storage** | Cloudinary (User-uploaded images for Stories/Reviews) |

## 3. Core Features

### 🚌 Booking Engine
- **Smart Search**: Filter by city, date, bus type (AC/Sleeper), and price range.
- **Real-time Seat Selection**: Interactive bus layout with a 10-minute seat locking mechanism (via `SeatLock` collection) to prevent double-booking.
- **Dynamic Fare Calculation**: Automatic tax calculation and coupon code validation.

### 💳 Payment & Security
- **Razorpay Integration**: Secure checkout supporting all Indian payment methods.
- **Signature Verification**: Server-side cryptographic verification of every payment to prevent fraud.
- **PNR Generation**: Unique ticket identification generated only after successful payment.

### 📢 Community & Engagement
- **Travel Stories**: A social feed where users share journey experiences with photos and ratings.
- **Discussion Forum**: Categorized threads for travel tips, route queries, and general discussion.
- **Elite Reviews**: A weighted review system (Punctuality 50%, Cleanliness 30%, Amenities 20%) that calculates an "Elite Score" for bus operators.

### 🔔 Notifications & History
- **In-App Notifications**: Real-time alerts for booking confirmations and system updates.
- **Email Tickets**: Automated HTML tickets sent via Resend upon successful booking.
- **Booking History**: Categorized view of Upcoming, Completed, and Cancelled journeys.

### 🛠 Admin Dashboard
- **Fleet Management**: Add/Edit/Remove buses and define complex routes with multiple waypoints.
- **Moderation**: Approve or reject user-submitted stories and reviews.
- **Analytics**: Overview of total revenue, booking trends, and user growth.

## 4. Database Schema (MongoDB)
- `User`: Profiles, contact info, and preferences.
- `Bus`: Vehicle details, class (Premium/Luxury), and amenities.
- `Route`: City paths, timings, and pricing.
- `Booking`: PNR, passenger details, and payment status.
- `Notification`: User-specific alerts and read status.
- `Review/Story/Forum`: Community-generated content.

## 5. Deployment Guide — Google Cloud Platform

| Setting | Value |
| :--- | :--- |
| **Service Type** | Managed Web Service / Cloud Run |
| **Architecture** | Containerized Monolith (Frontend + Backend together) |
| **Framework Preset** | Vite + Node.js (Integrated) |
| **Build Command** | `npm install && npm run build` |
| **Output Directory** | `dist/` (served via Express) |
| **Root Directory** | `/` (where server.ts exists) |
| **Static Middleware** | `app.use(express.static(path.join(__dirname, '../dist')))` |
| **Routing Logic** | `/api` → Backend, others → Frontend |
| **Deployment** | Auto CI/CD via GitHub (main branch) |

## 6. Environment Configuration
The app requires the following secrets to be fully functional:
- `MONGODB_URI`: Connection to your database cluster.
- `RAZORPAY_KEY_ID / SECRET`: Payment gateway credentials.
- `RESEND_API_KEY`: For sending confirmation emails.
- `GEMINI_API_KEY`: For AI features.
- `FIREBASE_CONFIG`: For frontend authentication.
- `FRONTEND_URL`: The production URL of your Cloud Run service.

---
*Generated for TravelBus Elite Project — 2026*
