import React, { useState, useEffect } from 'react';
import { MessageSquare, Search, Trash2, Flag, Pin, Clock, User, Loader2, ChevronUp } from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';

export default function AdminForumPage() {
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchPosts();
  }, []);

  const fetchPosts = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/forum/posts');
      const data = await res.json();
      if (data.success) {
        setPosts(data.posts);
      }
    } catch (error) {
      toast.error('Failed to fetch forum posts');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (postId: string) => {
    if (!confirm('Are you sure you want to delete this post? This action cannot be undone.')) return;
    try {
      const res = await fetch(`/api/admin/forum/posts/${postId}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Post deleted successfully');
        fetchPosts();
      }
    } catch (error) {
      toast.error('Failed to delete post');
    }
  };

  const toggleFlag = async (postId: string, currentFlag: boolean) => {
    try {
      const res = await fetch(`/api/admin/forum/posts/${postId}/toggle-flag`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isFlagged: !currentFlag })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(currentFlag ? 'Post unflagged' : 'Post flagged for review');
        fetchPosts();
      }
    } catch (error) {
      toast.error('Failed to update post status');
    }
  };

  const filteredPosts = posts.filter(post => 
    post.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    post.authorName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-red-600" /></div>;

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Forum Moderation</h1>
          <p className="text-slate-500 font-medium">Manage community discussions and moderate content.</p>
        </div>
        <div className="bg-white px-4 py-2 rounded-xl border border-slate-100 shadow-sm">
          <span className="text-sm font-bold text-slate-900">{posts.length} Total Posts</span>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex gap-4">
        <div className="flex-grow relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
          <input 
            type="text" 
            placeholder="Search by title or author..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-red-500 outline-none transition-all text-slate-900"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {filteredPosts.map((post) => (
          <motion.div 
            key={post._id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`bg-white p-6 rounded-3xl border transition-all shadow-sm flex gap-6 ${
              post.isFlagged ? 'border-red-200 bg-red-50/30' : 'border-slate-100'
            }`}
          >
            <div className="flex flex-col items-center gap-1 pt-1">
              <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-400">
                <ChevronUp className="w-5 h-5" />
              </div>
              <span className="text-sm font-bold text-slate-500">{post.upvotes?.length || 0}</span>
            </div>

            <div className="flex-1 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-widest text-red-600">
                  <span>{post.category}</span>
                  <span className="text-slate-200">•</span>
                  <span className="text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {new Date(post.createdAt).toLocaleDateString()}
                  </span>
                  {post.isFlagged && (
                    <span className="bg-red-600 text-white px-2 py-0.5 rounded flex items-center gap-1">
                      <Flag className="w-3 h-3" /> FLAGGED
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <button 
                    onClick={() => toggleFlag(post._id, post.isFlagged)}
                    className={`p-2 rounded-xl border transition-all ${
                      post.isFlagged 
                        ? 'bg-red-600 border-red-600 text-white' 
                        : 'bg-white border-slate-200 text-slate-400 hover:text-red-600 hover:border-red-200'
                    }`}
                    title={post.isFlagged ? "Unflag Post" : "Flag Post"}
                  >
                    <Flag className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => handleDelete(post._id)}
                    className="p-2 bg-white border border-slate-200 text-slate-400 hover:text-red-600 hover:border-red-200 rounded-xl transition-all"
                    title="Delete Post"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <h3 className="text-xl font-bold text-slate-900">{post.title}</h3>
              <p className="text-slate-500 text-sm line-clamp-2 leading-relaxed">
                {post.body}
              </p>

              <div className="flex items-center gap-6 pt-2">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center font-bold text-xs text-slate-600">
                    {post.authorName.charAt(0)}
                  </div>
                  <span className="text-sm font-medium text-slate-700">{post.authorName}</span>
                </div>
                <div className="flex items-center gap-4 text-slate-400 text-xs font-medium">
                  <span>{post.repliesCount || 0} replies</span>
                  <span>{post.views || 0} views</span>
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {filteredPosts.length === 0 && (
        <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-slate-200">
          <MessageSquare className="w-12 h-12 text-slate-200 mx-auto mb-4" />
          <p className="text-slate-400 font-medium">No forum posts found.</p>
        </div>
      )}
    </div>
  );
}
