import React, { useState, useEffect } from 'react';
import { auth, db } from '../../firebase';
import { doc, getDoc, updateDoc, collection, query, where, getDocs, deleteDoc } from 'firebase/firestore';
import { User as UserIcon, Mail, Phone, Globe, Shield, LogOut, Camera, Star, ClipboardList, BookOpen, Bell, Lock, Trash2, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

export default function ProfilePage() {
  const { t, i18n } = useTranslation();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('personal');
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({ 
    name: '', 
    phone: '', 
    preferredLang: 'en',
    notificationPreferences: {
      email: true,
      sms: true,
      push: true,
      promotions: false
    }
  });
  const [reviews, setReviews] = useState<any[]>([]);
  const [passwordData, setPasswordData] = useState({ newPassword: '', confirmPassword: '' });
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error(t('profile.password_match_error', 'Passwords do not match'));
      return;
    }
    if (passwordData.newPassword.length < 6) {
      toast.error(t('profile.password_length_error', 'Password must be at least 6 characters'));
      return;
    }

    try {
      setUpdatingPassword(true);
      const { updatePassword } = await import('firebase/auth');
      await updatePassword(auth.currentUser, passwordData.newPassword);
      toast.success(t('profile.password_update_success', 'Password updated successfully!'));
      setPasswordData({ newPassword: '', confirmPassword: '' });
    } catch (error: any) {
      console.error("Error updating password:", error);
      if (error.code === 'auth/requires-recent-login') {
        toast.error(t('profile.reauth_required', 'For security, please log out and back in to change your password.'));
      } else {
        toast.error(error.message || t('profile.password_update_error', 'Failed to update password.'));
      }
    } finally {
      setUpdatingPassword(false);
    }
  };

  useEffect(() => {
    fetchUserData();
  }, []);

  const fetchUserData = async () => {
    if (auth.currentUser) {
      const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
      if (userDoc.exists()) {
        const data = userDoc.data();
        setUser(data);
        setFormData({ 
          name: data.name || '', 
          phone: data.phone || '', 
          preferredLang: data.preferredLang || 'en',
          notificationPreferences: data.notificationPreferences || {
            email: true,
            sms: true,
            push: true,
            promotions: false
          }
        });
      }

      // Fetch Reviews
      const reviewsQuery = query(collection(db, 'reviews'), where('userId', '==', auth.currentUser.uid));
      const reviewsSnapshot = await getDocs(reviewsQuery);
      setReviews(reviewsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }
    setLoading(false);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;

    try {
      // Update Firestore
      await updateDoc(doc(db, 'users', auth.currentUser.uid), formData);
      
      // Update MongoDB
      await fetch('/api/users/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: auth.currentUser.uid, ...formData })
      });

      // Update i18n if language changed
      if (formData.preferredLang !== i18n.language) {
        i18n.changeLanguage(formData.preferredLang);
        localStorage.setItem('rb_lang', formData.preferredLang);
      }

      setUser({ ...user, ...formData });
      setEditing(false);
      alert(t('profile.save_success', 'Profile updated successfully!'));
    } catch (error) {
      console.error("Error updating profile:", error);
      alert(t('profile.save_error', 'Failed to update profile.'));
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !auth.currentUser) return;

    const formData = new FormData();
    formData.append('image', file);
    formData.append('folder', 'profile_pics');

    try {
      setLoading(true);
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      
      if (data.success && data.url) {
        await updateDoc(doc(db, 'users', auth.currentUser.uid), { avatar: data.url });
        setUser({ ...user, avatar: data.url });
        toast.success(t('profile.upload_success', 'Profile photo updated!'));
      } else {
        throw new Error(data.error);
      }
    } catch (error) {
      console.error("Error uploading avatar:", error);
      toast.error(t('profile.upload_error', 'Failed to upload photo.'));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm(t('profile.delete_confirm'))) return;
    
    try {
      if (auth.currentUser) {
        await deleteDoc(doc(db, 'users', auth.currentUser.uid));
        await auth.currentUser.delete();
        window.location.href = '/';
      }
    } catch (error) {
      console.error("Error deleting account:", error);
      alert("Please re-authenticate to delete your account.");
    }
  };

  if (loading) return <LoadingSpinner />;

  const tabs = [
    { id: 'personal', label: t('profile.personal_info'), icon: UserIcon },
    { id: 'notifications', label: t('profile.notifications'), icon: Bell },
    { id: 'security', label: t('profile.security'), icon: Shield },
    { id: 'reviews', label: t('profile.my_reviews'), icon: Star },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 py-12 space-y-12 bg-slate-50 min-h-screen transition-colors">
      <div className="flex flex-col lg:flex-row gap-12">
        {/* Sidebar */}
        <aside className="w-full lg:w-80 space-y-8">
          <div className="bg-white p-8 rounded-[40px] border border-slate-200 shadow-sm text-center space-y-6 transition-colors">
            <div className="relative inline-block">
              <div className="w-32 h-32 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 text-4xl font-bold border-4 border-white shadow-lg overflow-hidden">
                {user?.avatar ? (
                  <img src={user.avatar} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  user?.name?.[0] || user?.email?.[0].toUpperCase()
                )}
              </div>
              <label className="absolute bottom-0 right-0 w-10 h-10 bg-blue-600 text-white rounded-full flex items-center justify-center border-4 border-white hover:bg-blue-700 transition-all cursor-pointer">
                <Camera className="w-4 h-4" />
                <input type="file" className="hidden" onChange={handleAvatarUpload} accept="image/*" />
              </label>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-slate-900">{user?.name}</h2>
              <p className="text-slate-500 font-medium">{user?.email}</p>
            </div>
          </div>

          <nav className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm space-y-1 transition-colors">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button 
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${
                    activeTab === tab.id 
                      ? 'bg-blue-50 text-blue-600' 
                      : 'text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <div className="flex-grow space-y-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="bg-white p-10 rounded-[40px] border border-slate-200 shadow-sm transition-colors"
            >
              {activeTab === 'personal' && (
                <div className="space-y-8">
                  <div className="flex justify-between items-center">
                    <h3 className="text-2xl font-bold text-slate-900">{t('profile.personal_info')}</h3>
                    {!editing && (
                      <button 
                        onClick={() => setEditing(true)}
                        className="text-sm font-bold text-blue-600 hover:underline uppercase tracking-widest"
                      >
                        {t('profile.edit_profile')}
                      </button>
                    )}
                  </div>

                  <form onSubmit={handleUpdate} className="space-y-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">{t('profile.full_name')}</label>
                        <div className="relative">
                          <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                          <input 
                            type="text" 
                            disabled={!editing}
                            className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-60 transition-all"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">{t('profile.email')}</label>
                        <div className="relative">
                          <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                          <input 
                            type="email" 
                            disabled
                            className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-slate-900 opacity-60 cursor-not-allowed"
                            value={user?.email || ''}
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">{t('profile.phone')}</label>
                        <div className="relative">
                          <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                          <input 
                            type="tel" 
                            disabled={!editing}
                            className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-60 transition-all"
                            value={formData.phone}
                            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-widest ml-1">Preferred Language</label>
                        <div className="relative">
                          <Globe className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                          <select 
                            disabled={!editing}
                            className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none disabled:opacity-60 transition-all appearance-none"
                            value={formData.preferredLang}
                            onChange={(e) => setFormData({ ...formData, preferredLang: e.target.value })}
                          >
                            <option value="en">English</option>
                            <option value="hi">हिंदी (Hindi)</option>
                            <option value="te">తెలుగు (Telugu)</option>
                            <option value="ta">தமிழ் (Tamil)</option>
                            <option value="mr">मराठी (Marathi)</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {editing && (
                      <div className="flex gap-4">
                        <button 
                          type="submit"
                          className="bg-blue-600 text-white px-8 py-4 rounded-2xl font-bold hover:bg-blue-700 transition-all shadow-lg shadow-blue-900/10"
                        >
                          {t('profile.save_changes')}
                        </button>
                        <button 
                          type="button"
                          onClick={() => setEditing(false)}
                          className="bg-slate-100 text-slate-600 px-8 py-4 rounded-2xl font-bold hover:bg-slate-200 transition-all"
                        >
                          {t('profile.cancel')}
                        </button>
                      </div>
                    )}
                  </form>
                </div>
              )}

              {activeTab === 'notifications' && (
                <div className="space-y-8">
                  <h3 className="text-2xl font-bold text-slate-900">{t('profile.notifications')}</h3>
                  <div className="space-y-6">
                    {[
                      { id: 'email', label: 'Email Notifications', desc: 'Receive booking confirmations and updates via email.' },
                      { id: 'sms', label: 'SMS Notifications', desc: 'Get real-time trip alerts and PNR details on your phone.' },
                      { id: 'push', label: 'Push Notifications', desc: 'Stay updated with app alerts and live tracking info.' },
                      { id: 'promotions', label: 'Promotional Offers', desc: 'Be the first to know about discounts and elite deals.' },
                    ].map((pref) => (
                      <div key={pref.id} className="flex items-center justify-between p-6 bg-slate-50 rounded-3xl border border-slate-100">
                        <div className="space-y-1">
                          <div className="font-bold text-slate-900">{pref.label}</div>
                          <div className="text-sm text-slate-500">{pref.desc}</div>
                        </div>
                        <button 
                          onClick={async () => {
                            const newPrefs = { ...formData.notificationPreferences, [pref.id]: !formData.notificationPreferences[pref.id as keyof typeof formData.notificationPreferences] };
                            setFormData({ ...formData, notificationPreferences: newPrefs });
                            try {
                              // Auto-save for notifications - Update both Firestore and MongoDB
                              await updateDoc(doc(db, 'users', auth.currentUser!.uid), { notificationPreferences: newPrefs });
                              await fetch('/api/users/profile', {
                                method: 'PATCH',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ uid: auth.currentUser!.uid, notificationPreferences: newPrefs })
                              });
                            } catch (e) {
                              console.error("Sync error:", e);
                            }
                          }}
                          className={`w-14 h-8 rounded-full relative transition-all ${
                            formData.notificationPreferences[pref.id as keyof typeof formData.notificationPreferences] ? 'bg-blue-600' : 'bg-slate-200'
                          }`}
                        >
                          <div className={`absolute top-1 w-6 h-6 bg-white rounded-full transition-all ${
                            formData.notificationPreferences[pref.id as keyof typeof formData.notificationPreferences] ? 'left-7' : 'left-1'
                          }`} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'security' && (
                <div className="space-y-10">
                  <div className="space-y-6">
                    <h3 className="text-2xl font-bold text-slate-900">{t('profile.security')}</h3>
                    
                    {/* Change Password */}
                    <form onSubmit={handleUpdatePassword} className="p-8 bg-slate-50 rounded-[32px] border border-slate-100 space-y-6">
                      <div className="flex items-center gap-3 text-slate-900 font-bold">
                        <Lock className="w-5 h-5 text-blue-600" />
                        {t('profile.change_password')}
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{t('profile.new_password')}</label>
                          <input 
                            type="password" 
                            placeholder="••••••••" 
                            className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                            value={passwordData.newPassword}
                            onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{t('profile.confirm_password', 'Confirm New Password')}</label>
                          <input 
                            type="password" 
                            placeholder="••••••••" 
                            className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                            value={passwordData.confirmPassword}
                            onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                            required
                          />
                        </div>
                      </div>
                      <button 
                        type="submit"
                        disabled={updatingPassword}
                        className="bg-slate-900 text-white px-6 py-3 rounded-xl font-bold hover:bg-blue-600 hover:text-white transition-all disabled:opacity-50"
                      >
                        {updatingPassword ? 'Updating...' : 'Update Password'}
                      </button>
                    </form>

                    {/* Active Sessions */}
                    <div className="p-8 bg-slate-50 rounded-[32px] border border-slate-100 space-y-4">
                      <div className="flex items-center gap-3 text-slate-900 font-bold">
                        <Globe className="w-5 h-5 text-blue-600" />
                        Active Sessions
                      </div>
                      <div className="flex items-center justify-between py-3 border-b border-slate-100">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                            <Globe className="w-5 h-5 text-blue-600" />
                          </div>
                          <div>
                            <div className="font-bold text-slate-900">Chrome on MacOS</div>
                            <div className="text-xs text-slate-500">Mumbai, India • Active now</div>
                          </div>
                        </div>
                        <div className="text-xs font-bold text-green-600 bg-green-50 px-3 py-1 rounded-full">Current</div>
                      </div>
                    </div>

                    {/* Danger Zone */}
                    <div className="pt-8 border-t border-slate-100">
                      <div className="p-8 bg-red-50 rounded-[32px] border border-red-100 space-y-4">
                        <div className="flex items-center gap-3 text-red-600 font-bold">
                          <Trash2 className="w-5 h-5" />
                          {t('profile.delete_account')}
                        </div>
                        <p className="text-sm text-red-500/80">Once you delete your account, there is no going back. Please be certain.</p>
                        <button 
                          onClick={handleDeleteAccount}
                          className="bg-red-600 text-white px-6 py-3 rounded-xl font-bold hover:bg-red-700 transition-all shadow-lg shadow-red-900/10"
                        >
                          Delete Account
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'reviews' && (
                <div className="space-y-8">
                  <h3 className="text-2xl font-bold text-slate-900">{t('profile.my_reviews')}</h3>
                  {reviews.length === 0 ? (
                    <div className="text-center py-20 space-y-4">
                      <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto">
                        <Star className="w-10 h-10 text-slate-300" />
                      </div>
                      <p className="text-slate-500 font-medium">You haven't shared any travel experiences yet.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-6">
                      {reviews.map((review) => (
                        <div key={review.id} className="p-8 bg-slate-50 rounded-[32px] border border-slate-100 space-y-4">
                          <div className="flex justify-between items-start">
                            <div className="space-y-1">
                              <div className="font-bold text-slate-900">{review.busName || 'TravelBus Express'}</div>
                              <div className="text-xs text-slate-500">{new Date(review.createdAt).toLocaleDateString()}</div>
                            </div>
                            <div className="flex items-center gap-1 bg-blue-600 text-white px-3 py-1 rounded-full text-xs font-bold">
                              <Star className="w-3 h-3 fill-current" /> {review.rating}
                            </div>
                          </div>
                          <p className="text-slate-600 italic">"{review.comment}"</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
