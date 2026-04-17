import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  uid: { type: String, required: true }, // Firebase UID
  title: { type: String, required: true },
  message: { type: String, required: true },
  type: { type: String, enum: ['Booking', 'Payment', 'Promotion', 'System'], default: 'System' },
  isRead: { type: Boolean, default: false },
  data: { type: mongoose.Schema.Types.Mixed }, // Optional extra data (e.g., bookingId)
  createdAt: { type: Date, default: Date.now }
});

export const Notification = mongoose.model('Notification', notificationSchema);
