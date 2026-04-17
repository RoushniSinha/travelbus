import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Bus, ArrowLeft } from 'lucide-react';
import { motion } from 'framer-motion';
import { auth } from '../../firebase';
import { sendPasswordResetEmail } from 'firebase/auth';
import { toast } from 'sonner';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const normalizedEmail = email.toLowerCase().trim();
      // Step 1: Check if email is registered
      const checkRes = await fetch(`/api/auth/check-email?email=${encodeURIComponent(normalizedEmail)}`);
      const { exists } = await checkRes.json();

      if (!exists) {
        toast.error('This email is not registered with us.');
        setLoading(false);
        return;
      }

      // Step 2: Send reset email
      await sendPasswordResetEmail(auth, email);
      setSubmitted(true);
      toast.success('Password reset email sent! Check your inbox.');
    } catch (err: any) {
      console.error('Password Reset Error:', err);
      toast.error(err.message || 'Failed to send reset email');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-64px)] flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white w-full max-w-md rounded-3xl shadow-xl border border-slate-100 overflow-hidden"
      >
        <div className="p-8 space-y-8">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Bus className="text-white w-6 h-6" />
            </div>
            <h1 className="text-3xl font-bold text-slate-900">Reset Password</h1>
            <p className="text-slate-500">Enter your email to receive a reset link</p>
          </div>

          {!submitted ? (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <label className="text-sm font-bold text-slate-700 ml-1">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                  <input 
                    type="email" 
                    className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <button 
                type="submit"
                disabled={loading}
                className="w-full bg-blue-600 text-white py-4 rounded-xl font-bold hover:bg-blue-700 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? 'Sending...' : 'Send Reset Link'}
              </button>
            </form>
          ) : (
            <div className="text-center space-y-6">
              <div className="bg-green-50 text-green-700 p-6 rounded-2xl border border-green-100">
                <p className="font-medium text-sm">
                  We've sent a password reset link to <span className="font-bold">{email}</span>.
                </p>
                <p className="text-xs mt-2 text-green-600">
                  Please check your spam folder if you don't see it in your inbox.
                </p>
              </div>
              <Link 
                to="/login"
                className="inline-flex items-center gap-2 text-blue-600 font-bold hover:underline"
              >
                <ArrowLeft className="w-4 h-4" /> Back to Login
              </Link>
            </div>
          )}

          {!submitted && (
            <div className="text-center">
              <Link 
                to="/login"
                className="inline-flex items-center gap-2 text-slate-500 font-bold hover:text-blue-600 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" /> Back to Login
              </Link>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
