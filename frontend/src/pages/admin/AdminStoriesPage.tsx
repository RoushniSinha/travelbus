import React, { useState, useEffect } from 'react';
import { BookOpen, Search, Trash2, CheckCircle, XCircle, Eye, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import { toast } from 'sonner';

export default function AdminStoriesPage() {
  const [stories, setStories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchStories();
  }, []);

  const fetchStories = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/stories');
      const data = await res.json();
      if (data.success) {
        setStories(data.stories);
      }
    } catch (error) {
      toast.error('Failed to fetch stories');
    } finally {
      setLoading(false);
    }
  };

  const toggleApproval = async (storyId: string, currentStatus: boolean) => {
    try {
      const res = await fetch(`/api/admin/stories/${storyId}/approve`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isApproved: !currentStatus })
      });
      const data = await res.json();
      if (data.success) {
        toast.success(currentStatus ? 'Story approval revoked' : 'Story approved successfully');
        fetchStories();
      }
    } catch (error) {
      toast.error('Failed to update story status');
    }
  };

  const handleDelete = async (storyId: string) => {
    if (!confirm('Are you sure you want to delete this story?')) return;
    try {
      const res = await fetch(`/api/admin/stories/${storyId}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Story deleted successfully');
        fetchStories();
      }
    } catch (error) {
      toast.error('Failed to delete story');
    }
  };

  const filteredStories = stories.filter(story => 
    story.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    story.authorName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="w-8 h-8 animate-spin text-red-600" /></div>;

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Travel Stories</h1>
          <p className="text-slate-500 font-medium">Moderate and manage community travel stories.</p>
        </div>
        <div className="bg-white px-4 py-2 rounded-xl border border-slate-100 shadow-sm">
          <span className="text-sm font-bold text-slate-900">{stories.length} Total Stories</span>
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredStories.map((story) => (
          <motion.div 
            key={story._id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden flex flex-col group hover:border-red-500/30 transition-all"
          >
            <div className="h-48 relative overflow-hidden">
              <img 
                src={story.images?.[0] || story.coverImage || `https://picsum.photos/seed/${story._id}/800/600`} 
                alt={story.title} 
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                referrerPolicy="no-referrer" 
              />
              <div className="absolute top-4 right-4 flex gap-2">
                <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest shadow-lg ${
                  story.isApproved ? 'bg-green-500 text-white' : 'bg-yellow-500 text-white'
                }`}>
                  {story.isApproved ? 'Approved' : 'Pending'}
                </span>
              </div>
            </div>
            <div className="p-6 flex-grow space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-xl font-bold text-slate-900 line-clamp-1">{story.title}</h3>
                  <p className="text-sm text-slate-500">By {story.authorName}</p>
                </div>
                <div className="flex items-center gap-1 text-slate-400 text-sm">
                  <Eye className="w-4 h-4" /> {story.views || 0}
                </div>
              </div>
              <p className="text-slate-600 text-sm line-clamp-3 leading-relaxed">
                {story.body || story.content}
              </p>
              <div className="flex gap-2 pt-4 border-t border-slate-50">
                <button 
                  onClick={() => toggleApproval(story._id, story.isApproved)}
                  className={`flex-grow py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all ${
                    story.isApproved 
                      ? 'bg-red-50 text-red-600 hover:bg-red-100' 
                      : 'bg-green-50 text-green-600 hover:bg-green-100'
                  }`}
                >
                  {story.isApproved ? 'Revoke Approval' : 'Approve Story'}
                </button>
                <button 
                  onClick={() => handleDelete(story._id)}
                  className="p-3 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all border border-transparent hover:border-red-100"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {filteredStories.length === 0 && (
        <div className="text-center py-12 bg-white rounded-3xl border border-dashed border-slate-200">
          <BookOpen className="w-12 h-12 text-slate-200 mx-auto mb-4" />
          <p className="text-slate-400 font-medium">No stories found matching your criteria.</p>
        </div>
      )}
    </div>
  );
}
