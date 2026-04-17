# TravelBus Elite — Project Summary & Deployment Guide

This document provides a structured overview of the TravelBus Elite project, its architecture, and the recommended deployment strategy for a production-ready environment.

## 1. Project Overview

| Category | Details |
| :--- | :--- |
| **Project Name** | TravelBus Elite |
| **Description** | A premium full-stack bus reservation system with real-time tracking, community stories, and AI-powered travel assistance. |
| **Frontend Stack** | React 19, Tailwind CSS v4, Motion, Lucide Icons |
| **Backend Stack** | Node.js, Express, TypeScript, Mongoose |
| **Primary Database** | MongoDB Atlas (Cloud NoSQL) |
| **Identity Layer** | Firebase Authentication (Google Login) |

---

## 2. Deployment Guide (18.0)

### 🔹 18.1 Integrated Deployment — Google Cloud Platform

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

### 🔹 18.2 Backend & Data Configuration

| Setting | Value |
| :--- | :--- |
| **Runtime** | Node.js (v20+) |
| **Execution Engine** | `tsx` (TypeScript runtime) |
| **Database** | MongoDB Atlas (Cloud) |
| **Authentication** | Firebase Authentication |
| **Environment** | `NODE_ENV=production` |
| **CORS Policy** | Restricted to frontend domain |
| **Cold Start** | Managed by Cloud Run (low latency) |

### 🔹 18.3 Required Environment Variables

| Variable Name | Description |
| :--- | :--- |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `RAZORPAY_KEY_ID` | Public key (payments) |
| `RAZORPAY_KEY_SECRET` | Private key (verification) |
| `RESEND_API_KEY` | Email service (tickets) |
| `TWILIO_AUTH_TOKEN` | SMS alerts |
| `GEMINI_API_KEY` | AI moderation (Stories) |
| `FIREBASE_CONFIG` | Client-side auth config |
| `FIREBASE_ADMIN_*` | Server-side Firebase keys |
| `CLOUDINARY_URL` | Media upload/storage |

### 🔹 18.4 Critical Post-Deployment Steps

| Step | Action |
| :--- | :--- |
| **Firebase Setup** | Add domain in Firebase → Authentication → Settings |
| **Razorpay Webhook** | Set URL → `/api/razorpay-webhook` |
| **MongoDB Access** | Whitelist IP (`0.0.0.0/0` or server IP) |
| **Security** | Keep all secrets in cloud (never GitHub) |
| **Performance** | Unified deployment = faster API + UI communication |

---

## 📌 Project Note
*   **Performance**: Unified deployment improves performance by eliminating CORS pre-flight delays.
*   **Security**: All sensitive services (Razorpay, Twilio, Resend) stay secure on the backend.
*   **Scalability**: Ideal for scalable full-stack apps on Google Cloud Platform.

---
*Generated for TravelBus Elite Project — 2026*
