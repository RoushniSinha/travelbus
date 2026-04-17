# TravelBus - Full Stack Bus Booking Application

This project is a high-performance bus booking application built with React, Node.js, Express, and MongoDB.

## 🚀 Local Development Setup

Follow these steps to get the project running on your local machine.

### 1. Prerequisites
* **Node.js**: Version 18.x or higher.
* **MongoDB**: A running MongoDB instance (Local or Atlas).

### 2. Installation
1. Clone your repository or download the source code.
2. Open your terminal in the root directory and run:
   ```bash
   npm install
   ```

### 3. Environment Configuration
Create a `.env` file in the root directory based on `.env.example`:

```env
# Database
MONGODB_URI=your_mongodb_connection_string

# Authentication
JWT_SECRET=anything_random_here

# Optional: AI Features
GEMINI_API_KEY=your_gemini_key

# Optional: Payments & SMS
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
```

### 4. Running the Application
To start both the frontend and backend in development mode:
```bash
npm run dev
```

The application will be available at: **http://localhost:3000**

## 🏗️ Building for Production
To create a production-ready build:
```bash
npm run build
```
This will generate a `dist` folder containing the compiled frontend assets. The backend is configured to serve these automatically in production mode.

## 📁 Project Structure
- `/frontend`: React application (Vite, Tailwind CSS, Framer Motion)
- `/backend`: Express server (Mongoose models, API routes, Seeding logic)
- `server.ts`: Entry point for the full-stack application.
