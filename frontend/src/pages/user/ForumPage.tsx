import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MessageSquare, ThumbsUp, Eye, Search, Filter, Plus, TrendingUp, Award, Clock, X, Send, Loader2, ChevronUp } from 'lucide-react';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { auth } from '../../firebase';
import { toast } from 'sonner';

export default function ForumPage() {
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [contributors, setContributors] = useState<any[]>([]);
  
  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedPost, setSelectedPost] = useState<any>(null);
  const [replies, setReplies] = useState<any[]>([]);
  const [isPostLoading, setIsPostLoading] = useState(false);

  // Form States
  const [newPost, setNewPost] = useState({ title: '', body: '', category: 'General Discussion' });
  const [newReply, setNewReply] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const user = auth.currentUser;

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [postsRes, contributorsRes] = await Promise.all([
        fetch('/api/forum/posts'),
        fetch('/api/forum/top-contributors')
      ]);
      const postsData = await postsRes.json();
      const contributorsData = await contributorsRes.json();
      if (postsData.success) setPosts(postsData.posts);
      if (contributorsData.success) setContributors(contributorsData.contributors);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchPostDetails = async (postId: string) => {
    setIsPostLoading(true);
    try {
      const res = await fetch(`/api/forum/posts/${postId}`);
      const data = await res.json();
      if (data.success) {
        setSelectedPost(data.post);
        setReplies(data.replies);
      }
    } catch (e) {
      toast.error('Failed to load post details');
    } finally {
      setIsPostLoading(false);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return toast.error('Please login to post');
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/forum/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newPost,
          authorId: user.uid,
          authorName: user.displayName || 'Anonymous',
          tags: newPost.title.split(' ').filter(word => word.startsWith('#'))
        })
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Post created successfully!');
        setIsCreateModalOpen(false);
        setNewPost({ title: '', body: '', category: 'General Discussion' });
        fetchData();
      }
    } catch (e) {
      toast.error('Failed to create post');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return toast.error('Please login to reply');
    if (!newReply.trim()) return;
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/forum/posts/${selectedPost._id}/replies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body: newReply,
          authorId: user.uid,
          authorName: user.displayName || 'Anonymous'
        })
      });
      const data = await res.json();
      if (data.success) {
        setReplies([...replies, data.reply]);
        setNewReply('');
        toast.success('Reply added!');
      }
    } catch (e) {
      toast.error('Failed to add reply');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpvote = async (postId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!user) return toast.error('Please login to upvote');
    try {
      const res = await fetch(`/api/forum/posts/${postId}/upvote`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.uid })
      });
      const data = await res.json();
      if (data.success) {
        setPosts(posts.map(p => p._id === postId ? { ...p, upvotes: data.upvotes } : p));
        if (selectedPost?._id === postId) {
          setSelectedPost({ ...selectedPost, upvotes: data.upvotes });
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  const categories = ['All', 'General Discussion', 'Travel Tips', 'Route Queries', 'Bus Reviews', 'Lost & Found'];

  const filteredPosts = posts.filter(post => {
    const matchesSearch = post.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         post.body.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = activeCategory === 'All' || post.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  if (loading) return <div className="min-h-screen flex items-center justify-center"><LoadingSpinner /></div>;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 py-12">
      <div className="max-w-7xl mx-auto px-4 space-y-12">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-end gap-8">
          <div className="space-y-4">
            <h1 className="text-5xl font-bold tracking-tight">Community Forum</h1>
            <p className="text-slate-500 text-lg max-w-2xl">
              Join the conversation, ask questions, and share your travel wisdom with fellow explorers.
            </p>
          </div>
          <button 
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-red-600 text-white px-8 py-4 rounded-2xl font-bold flex items-center gap-2 hover:bg-red-700 transition-all shadow-lg shadow-red-900/20"
          >
            <Plus className="w-5 h-5" />
            <span>Start New Discussion</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-12">
          {/* Main Content */}
          <div className="lg:col-span-3 space-y-8">
            {/* Search & Categories */}
            <div className="space-y-6">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input 
                  type="text"
                  placeholder="Search discussions..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-2xl py-4 pl-12 pr-4 focus:outline-none focus:border-red-500 transition-colors shadow-sm"
                />
              </div>
              <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
                {categories.map(cat => (
                  <button 
                    key={cat}
                    onClick={() => setActiveCategory(cat)}
                    className={`px-6 py-2 rounded-full border text-sm font-bold whitespace-nowrap transition-all ${
                      activeCategory === cat 
                        ? 'bg-red-600 border-red-600 text-white' 
                        : 'bg-white border-slate-200 text-slate-500 hover:border-red-500/50'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Posts List */}
            <div className="space-y-4">
              {filteredPosts.map((post, i) => (
                <motion.div 
                  key={post._id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  onClick={() => fetchPostDetails(post._id)}
                  className="bg-white p-6 rounded-3xl border border-slate-200 hover:border-red-500/30 transition-all group cursor-pointer shadow-sm hover:shadow-md"
                >
                  <div className="flex gap-6">
                    <div className="flex flex-col items-center gap-2 pt-1">
                      <button 
                        onClick={(e) => handleUpvote(post._id, e)}
                        className={`p-2 rounded-xl border transition-colors ${
                          user && post.upvotes?.includes(user.uid)
                            ? 'bg-red-50 border-red-200 text-red-600'
                            : 'bg-slate-50 border-slate-200 text-slate-400 hover:border-red-500'
                        }`}
                      >
                        <ChevronUp className="w-5 h-5" />
                      </button>
                      <span className="text-sm font-bold text-slate-500">{post.upvotes?.length || 0}</span>
                    </div>
                    <div className="flex-1 space-y-3">
                      <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-widest text-red-600">
                        <span>{post.category}</span>
                        <span className="text-slate-200">•</span>
                        <span className="text-slate-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {new Date(post.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <h3 className="text-xl font-bold group-hover:text-red-600 transition-colors text-slate-900">{post.title}</h3>
                      <p className="text-slate-500 text-sm line-clamp-2 leading-relaxed">
                        {post.body}
                      </p>
                      <div className="flex items-center gap-6 pt-2">
                        <div className="flex items-center gap-4">
                          <div className="w-8 h-8 bg-gradient-to-br from-red-500 to-red-600 rounded-full flex items-center justify-center font-bold text-xs text-white">
                            {post.authorName.charAt(0)}
                          </div>
                          <span className="text-sm font-medium text-slate-700">{post.authorName}</span>
                        </div>
                        <div className="flex items-center gap-4 text-slate-400">
                          <div className="flex items-center gap-1 text-xs">
                            <MessageSquare className="w-4 h-4" />
                            <span>{post.repliesCount || 0} replies</span>
                          </div>
                          <div className="flex items-center gap-1 text-xs">
                            <Eye className="w-4 h-4" />
                            <span>{post.views || 0} views</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-8">
            {/* Top Contributors */}
            <div className="bg-white p-8 rounded-3xl border border-slate-200 space-y-6 shadow-sm">
              <div className="flex items-center gap-3">
                <Award className="w-6 h-6 text-yellow-500" />
                <h3 className="text-xl font-bold text-slate-900">Top Contributors</h3>
              </div>
              <div className="space-y-6">
                {contributors.map((c, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-center font-bold text-sm text-red-600">
                        {c.initials}
                      </div>
                      <div className="space-y-0.5">
                        <p className="text-sm font-bold text-slate-900">{c.name}</p>
                        <p className="text-xs text-slate-500">{c.points} points</p>
                      </div>
                    </div>
                    {i === 0 && <div className="w-2 h-2 bg-green-500 rounded-full shadow-[0_0_10px_rgba(34,197,94,0.5)]"></div>}
                  </div>
                ))}
              </div>
            </div>

            {/* Trending Topics */}
            <div className="bg-white p-8 rounded-3xl border border-slate-200 space-y-6 shadow-sm">
              <div className="flex items-center gap-3">
                <TrendingUp className="w-6 h-6 text-red-500" />
                <h3 className="text-xl font-bold text-slate-900">Trending Topics</h3>
              </div>
              <div className="space-y-4">
                {['#MumbaiGoaRoute', '#SoloTravelTips', '#BestSleeperBuses', '#MonsoonTravel'].map(tag => (
                  <button key={tag} className="block text-sm font-medium text-slate-500 hover:text-red-600 transition-colors">
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Create Post Modal */}
      <AnimatePresence>
        {isCreateModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white w-full max-w-2xl rounded-[32px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <h2 className="text-2xl font-bold text-slate-900">Start a Discussion</h2>
                <button onClick={() => setIsCreateModalOpen(false)} className="p-2 hover:bg-white rounded-full transition-colors border border-slate-200">
                  <X className="w-6 h-6 text-slate-400" />
                </button>
              </div>
              <form onSubmit={handleCreatePost} className="flex-1 overflow-y-auto p-8 space-y-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Category</label>
                  <select 
                    value={newPost.category}
                    onChange={(e) => setNewPost({ ...newPost, category: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 px-6 focus:outline-none focus:border-red-500 transition-all font-medium appearance-none"
                  >
                    {categories.filter(c => c !== 'All').map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Title</label>
                  <input 
                    type="text"
                    required
                    placeholder="What's on your mind?"
                    value={newPost.title}
                    onChange={(e) => setNewPost({ ...newPost, title: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 px-6 focus:outline-none focus:border-red-500 transition-all font-medium"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Content</label>
                  <textarea 
                    required
                    rows={6}
                    placeholder="Share your thoughts, tips, or questions..."
                    value={newPost.body}
                    onChange={(e) => setNewPost({ ...newPost, body: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl py-4 px-6 focus:outline-none focus:border-red-500 transition-all font-medium resize-none"
                  />
                </div>
                <button 
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-red-600 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-red-700 transition-all shadow-xl shadow-red-900/20 disabled:opacity-50"
                >
                  {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
                  Post Discussion
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Post Detail Modal */}
      <AnimatePresence>
        {selectedPost && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="bg-white w-full max-w-3xl rounded-[32px] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-8 border-b border-slate-100 flex justify-between items-start bg-slate-50/50">
                <div className="space-y-2">
                  <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-widest text-red-600">
                    <span>{selectedPost.category}</span>
                    <span className="text-slate-200">•</span>
                    <span>{new Date(selectedPost.createdAt).toLocaleDateString()}</span>
                  </div>
                  <h2 className="text-2xl font-bold text-slate-900">{selectedPost.title}</h2>
                </div>
                <button onClick={() => setSelectedPost(null)} className="p-2 hover:bg-white rounded-full transition-colors border border-slate-200">
                  <X className="w-6 h-6 text-slate-400" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-8 space-y-8">
                {/* Post Body */}
                <div className="space-y-6">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-gradient-to-br from-red-500 to-red-600 rounded-full flex items-center justify-center font-bold text-sm text-white">
                      {selectedPost.authorName.charAt(0)}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">{selectedPost.authorName}</p>
                      <p className="text-xs text-slate-500">Author</p>
                    </div>
                  </div>
                  <p className="text-slate-700 leading-relaxed whitespace-pre-wrap">
                    {selectedPost.body}
                  </p>
                  <div className="flex items-center gap-4 pt-4 border-t border-slate-50">
                    <button 
                      onClick={(e) => handleUpvote(selectedPost._id, e)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-xl border transition-all ${
                        user && selectedPost.upvotes?.includes(user.uid)
                          ? 'bg-red-50 border-red-200 text-red-600'
                          : 'bg-slate-50 border-slate-200 text-slate-500 hover:border-red-500/50'
                      }`}
                    >
                      <ChevronUp className="w-5 h-5" />
                      <span className="font-bold">{selectedPost.upvotes?.length || 0}</span>
                    </button>
                  </div>
                </div>

                {/* Replies Section */}
                <div className="space-y-6 pt-8 border-t border-slate-100">
                  <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-red-600" />
                    Replies ({replies.length})
                  </h3>
                  
                  <div className="space-y-6">
                    {replies.map((reply) => (
                      <div key={reply._id} className="flex gap-4 group">
                        <div className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center font-bold text-xs text-slate-500 flex-shrink-0">
                          {reply.authorName.charAt(0)}
                        </div>
                        <div className="flex-1 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-bold text-slate-900">{reply.authorName}</span>
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                              {new Date(reply.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-sm text-slate-600 leading-relaxed bg-slate-50 p-4 rounded-2xl rounded-tl-none">
                            {reply.body}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Reply Input */}
              <div className="p-6 bg-slate-50 border-t border-slate-100">
                <form onSubmit={handleAddReply} className="relative">
                  <textarea 
                    rows={2}
                    placeholder={user ? "Write a reply..." : "Please login to reply"}
                    disabled={!user || isSubmitting}
                    value={newReply}
                    onChange={(e) => setNewReply(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-2xl py-4 pl-6 pr-16 focus:outline-none focus:border-red-500 transition-all font-medium resize-none shadow-sm disabled:opacity-50"
                  />
                  <button 
                    type="submit"
                    disabled={!user || isSubmitting || !newReply.trim()}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-3 bg-red-600 text-white rounded-xl hover:bg-red-700 transition-all shadow-lg shadow-red-900/20 disabled:opacity-50"
                  >
                    {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
