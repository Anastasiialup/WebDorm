'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import toast from 'react-hot-toast';

interface Announcement {
  id: string;
  title: string;
  content: string;
  category: string;
  type: 'POST' | 'POLL' | 'TABLE';
  imageUrl?: string;
  metadata?: any;
  createdAt: string;
  isPinned: boolean;
  author: { firstName: string, lastName: string, avatarUrl?: string };
  myVote?: number | null;
}

const categoryLabels: Record<string, string> = {
  GENERAL: 'ЗАГАЛЬНЕ',
  MAINTENANCE: 'ТЕХНІЧНЕ',
  PAYMENT: 'ОПЛАТА',
  EVENT: 'ПОДІЯ',
  EMERGENCY: 'ТЕРМІНОВО',
  RULES: 'ПРАВИЛА'
};

export default function StudentAnnouncementsPage() {
  const [ads, setAds] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    try {
      const data = await apiFetch<Announcement[]>('api/announcements');
      setAds(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function handleVote(adId: string, optionIndex: number) {
    try {
      await apiFetch(`api/announcements/${adId}/vote`, {
        method: 'POST',
        body: { optionIndex },
      });
      load(); // Reload to show new vote counts
    } catch (e) {
      toast.error('Помилка при голосуванні');
    }
  }

  if (loading) return <div className="p-10 text-center">Завантаження...</div>;

  return (
    <div className="min-h-screen bg-gray-950 p-6 md:p-12">
      <div className="max-w-4xl mx-auto space-y-10 animate-fade-in">
        <div className="flex items-center justify-between">
           <div>
              <h1 className="text-4xl font-black gradient-text tracking-tighter">ДОШКА ОГОЛОШЕНЬ</h1>
              <p className="text-gray-400 mt-2 font-medium italic">Остання інформація від адміністрації гуртожитку</p>
           </div>
           <a href="/dashboard" className="btn-ghost">← Назад</a>
        </div>

        <div className="space-y-8">
           {ads.map((ad) => (
             <div key={ad.id} className={`card overflow-hidden group transition-all hover:scale-[1.01] ${ad.isPinned ? 'border-indigo-500/50 ring-1 ring-indigo-500/20 shadow-lg shadow-indigo-500/5' : ''}`}>
                
                {/* Header */}
                <div className="p-6 pb-0 flex items-center justify-between">
                   <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gray-800 border border-gray-700 overflow-hidden">
                         {ad.author.avatarUrl ? <img src={ad.author.avatarUrl} alt="Author" className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center">👤</div>}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-gray-100">{ad.author.firstName} {ad.author.lastName}</div>
                        <div className="text-[10px] text-gray-500 uppercase font-black">{new Date(ad.createdAt).toLocaleString()}</div>
                      </div>
                   </div>
                   <div className="flex gap-2 items-center">
                      {ad.isPinned && <span className="badge badge-purple py-0.5 px-2 text-[10px]">📌 ЗАКРІПЛЕНО</span>}
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-black ${
                        ad.category === 'EMERGENCY' ? 'bg-red-500 text-white' :
                        ad.category === 'MAINTENANCE' ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30' :
                        'bg-gray-800 text-gray-400'
                      }`}>
                        {categoryLabels[ad.category] || ad.category}
                      </span>
                   </div>
                </div>

                {/* Content */}
                <div className="p-6 space-y-4">
                   <h2 className="text-2xl font-bold text-gray-100 leading-tight">{ad.title}</h2>
                   <p className="text-gray-300 leading-relaxed whitespace-pre-wrap">{ad.content}</p>
                   
                   {ad.imageUrl && (
                     <div className="rounded-2xl overflow-hidden border border-gray-800 shadow-2xl">
                       <img src={ad.imageUrl} alt={ad.title} className="w-full max-h-[500px] object-cover" />
                     </div>
                   )}

                   {/* Poll Logic */}
                   {ad.type === 'POLL' && ad.metadata?.options && (
                     <div className="p-6 bg-gray-900/40 rounded-3xl border border-gray-800/50 space-y-4">
                        <h4 className="text-sm font-bold text-indigo-400 flex items-center gap-2">
                          <span>📊</span> ОПИТУВАННЯ
                        </h4>
                        <div className="space-y-3">
                           {ad.metadata.options.map((opt: any, idx: number) => {
                             const totalVotes = ad.metadata.options.reduce((acc: number, o: any) => acc + (o.votes || 0), 0);
                             const percent = totalVotes > 0 ? Math.round(((opt.votes || 0) / totalVotes) * 100) : 0;
                             const hasVoted = ad.myVote !== undefined && ad.myVote !== null;
                             const isMyChoice = ad.myVote === idx;
                             
                             return (
                               <button 
                                 key={idx} 
                                 onClick={() => !hasVoted && handleVote(ad.id, idx)}
                                 disabled={hasVoted}
                                 className={`w-full text-left group/opt relative transition-all ${hasVoted ? 'cursor-default' : 'hover:scale-[1.01]'}`}
                               >
                                  <div className="flex items-center justify-between mb-1 px-1">
                                     <span className={`text-sm font-medium ${isMyChoice ? 'text-indigo-400 font-bold' : 'text-gray-200'}`}>
                                       {opt.text} {isMyChoice && ' (Ваш вибір)'}
                                     </span>
                                     <span className="text-xs font-bold text-gray-500">{percent}%</span>
                                  </div>
                                  <div className="h-2 w-full bg-gray-800 rounded-full overflow-hidden border border-gray-700/50">
                                     <div 
                                       className={`h-full transition-all duration-700 ease-out ${isMyChoice ? 'bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)]' : 'bg-gray-600'}`}
                                       style={{ width: `${percent}%` }}
                                     />
                                  </div>
                               </button>
                             );
                           })}
                        </div>
                        <div className="text-[10px] text-gray-600 text-center font-bold">
                           ВСЬОГО ГОЛОСІВ: {ad.metadata.options.reduce((acc: number, o: any) => acc + (o.votes || 0), 0)}
                        </div>
                     </div>
                   )}
                </div>

                <div className="h-2 bg-gradient-to-r from-transparent via-gray-800 to-transparent opacity-30" />
             </div>
           ))}

           {ads.length === 0 && (
             <div className="p-20 text-center card bg-gray-900/20">
                <div className="text-4xl mb-4">📭</div>
                <h3 className="text-xl font-bold text-gray-400">Наразі немає оголошень</h3>
                <p className="text-sm text-gray-600">Перевіряйте пізніше!</p>
             </div>
           )}
        </div>
      </div>
    </div>
  );
}
