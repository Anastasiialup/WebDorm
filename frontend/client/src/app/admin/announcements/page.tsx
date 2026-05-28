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
  isPublished: boolean;
  isPinned: boolean;
  imageUrl?: string;
  metadata?: any;
  createdAt: string;
  dormitoryId?: string;
  dormitory?: { name: string };
}

interface Dormitory {
  id: string;
  name: string;
}

export default function AdminAnnouncementsPage() {
  const [ads, setAds] = useState<Announcement[]>([]);
  const [dormitories, setDormitories] = useState<Dormitory[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAd, setEditingAd] = useState<Partial<Announcement> | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    try {
      const [adsData, dormsData] = await Promise.all([
        apiFetch<Announcement[]>(`api/announcements?all=true&t=${Date.now()}`),
        apiFetch<Dormitory[]>(`api/dormitories?t=${Date.now()}`)
      ]);
      setAds(adsData);
      setDormitories(dormsData);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    if (saving) return;
    if (!editingAd?.title || !editingAd?.content) return toast.error('Заповніть заголовок та зміст');
    
    setSaving(true);
    try {
      if (editingAd.id) {
        await apiFetch(`api/announcements/${editingAd.id}`, {
          method: 'PATCH',
          body: editingAd,
        });
      } else {
        await apiFetch('api/announcements', {
          method: 'POST',
          body: editingAd,
        });
      }
      setIsModalOpen(false);
      setEditingAd(null);
      load();
    } catch (e) {
      toast.error('Помилка збереження');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Видалити це оголошення?')) return;
    try {
      await apiFetch(`api/announcements/${id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      toast.error('Помилка видалення');
    }
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await apiFetch<{ url: string }>('api/upload/ad-image', {
        method: 'POST',
        body: formData,
      });
      setEditingAd(prev => ({ ...prev, imageUrl: res.url }));
    } catch (e) {
      toast.error('Помилка завантаження фото');
    } finally {
      setUploading(false);
    }
  }

  const categories = ['GENERAL', 'MAINTENANCE', 'PAYMENT', 'EVENT', 'EMERGENCY', 'RULES'];
  const categoryLabels: Record<string, string> = {
    GENERAL: 'ЗАГАЛЬНЕ',
    MAINTENANCE: 'ТЕХНІЧНЕ',
    PAYMENT: 'ОПЛАТА',
    EVENT: 'ПОДІЯ',
    EMERGENCY: 'ТЕРМІНОВО',
    RULES: 'ПРАВИЛА'
  };

  if (loading) return <div className="p-10 text-center">Завантаження...</div>;

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-6xl mx-auto space-y-8 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold gradient-text">Дошка оголошень</h1>
            <p className="text-gray-400">Керування новинами та опитуваннями для мешканців</p>
          </div>
          <div className="flex gap-4">
            <button 
              onClick={() => {
                setEditingAd({ 
                  category: 'GENERAL', 
                  type: 'POST', 
                  isPublished: true, 
                  isPinned: false,
                  dormitoryId: '',
                  metadata: { options: [] } 
                });
                setIsModalOpen(true);
              }}
              className="btn-primary"
            >
              + Створити оголошення
            </button>
            <a href="/dashboard" className="btn-ghost">← Назад</a>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {ads.map((ad) => (
            <div key={ad.id} className="card group overflow-hidden flex flex-col">
               {ad.imageUrl && (
                 <img src={ad.imageUrl} alt={ad.title} className="w-full h-40 object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
               )}
               <div className="p-6 flex-1 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      ad.category === 'EMERGENCY' ? 'bg-red-500/20 text-red-400' :
                      ad.category === 'MAINTENANCE' ? 'bg-orange-500/20 text-orange-400' :
                      'bg-indigo-500/20 text-indigo-400'
                    }`}>
                      {categoryLabels[ad.category] || ad.category}
                    </span>
                    <div className="flex flex-col items-end gap-1">
                      {ad.isPinned && <span title="Закріплено">📌</span>}
                      {!ad.isPublished && <span className="text-[10px] text-gray-500 font-bold uppercase">Чернетка</span>}
                      {ad.dormitory && <span className="text-[10px] text-amber-500 font-medium">🏢 {ad.dormitory.name}</span>}
                      {!ad.dormitoryId && <span className="text-[10px] text-gray-400 font-medium italic">🌍 Загальне</span>}
                    </div>
                  </div>
                  <h3 className="font-bold text-gray-100 line-clamp-1">{ad.title}</h3>
                  <p className="text-sm text-gray-400 line-clamp-2">{ad.content}</p>
                  
                  {ad.type === 'POLL' && (
                    <div className="text-[10px] text-indigo-400 font-bold">📊 ОПИТУВАННЯ ({ad.metadata?.options?.length || 0} вар.)</div>
                  )}

                  <div className="mt-auto pt-4 flex items-center justify-between border-t border-gray-800">
                    <span className="text-[10px] text-gray-600">{new Date(ad.createdAt).toLocaleDateString()}</span>
                    <div className="flex gap-2">
                       <button onClick={() => { setEditingAd(ad); setIsModalOpen(true); }} className="text-indigo-400 hover:text-white text-xs">Редагувати</button>
                       <button onClick={() => handleDelete(ad.id)} className="text-red-400 hover:text-white text-xs">Видалити</button>
                    </div>
                  </div>
               </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal for Creation/Editing */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto py-10">
           <div className="card max-w-2xl w-full p-8 space-y-6 my-auto">
              <div className="flex items-center justify-between border-b border-gray-800 pb-4">
                 <h2 className="text-xl font-bold text-gray-100">{editingAd?.id ? 'Редагувати' : 'Нове оголошення'}</h2>
                 <button onClick={() => { setIsModalOpen(false); setEditingAd(null); }} className="text-gray-500 hover:text-white">✕</button>
              </div>

              <div className="space-y-4">
                 <div className="grid grid-cols-2 gap-4">
                    <div className="col-span-2 space-y-1">
                        <label className="text-xs font-bold text-gray-500 uppercase">Гуртожиток (для кого)</label>
                        <select 
                          value={editingAd?.dormitoryId || ''}
                          onChange={(e) => setEditingAd(prev => ({ ...prev, dormitoryId: e.target.value || undefined }))}
                          className="input py-2"
                        >
                          <option value="">🌍 Для всіх гуртожитків (Загальносистемне)</option>
                          {dormitories.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                        </select>
                    </div>
                    <div className="space-y-1">
                       <label className="text-xs font-bold text-gray-500 uppercase">Категорія</label>
                       <select 
                         value={editingAd?.category}
                         onChange={(e) => setEditingAd(prev => ({ ...prev, category: e.target.value as any }))}
                         className="input py-2"
                       >
                         {categories.map(c => <option key={c} value={c}>{categoryLabels[c] || c}</option>)}
                       </select>
                    </div>
                    <div className="space-y-1">
                       <label className="text-xs font-bold text-gray-500 uppercase">Тип контенту</label>
                       <select 
                         value={editingAd?.type}
                         onChange={(e) => setEditingAd(prev => ({ 
                           ...prev, 
                           type: e.target.value as any,
                           metadata: e.target.value === 'POLL' ? { options: [] } : null
                         }))}
                         className="input py-2"
                       >
                         <option value="POST">📝 Звичайний пост</option>
                         <option value="POLL">📊 Опитування</option>
                       </select>
                    </div>
                 </div>

                 <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase">Заголовок</label>
                    <input 
                      type="text"
                      value={editingAd?.title}
                      onChange={(e) => setEditingAd(prev => prev ? ({ ...prev, title: e.target.value }) : null)}
                      className="input"
                      placeholder="Введіть заголовок..."
                    />
                 </div>

                 <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase">Зміст оголошення</label>
                    <textarea 
                      value={editingAd?.content}
                      onChange={(e) => setEditingAd(prev => prev ? ({ ...prev, content: e.target.value }) : null)}
                      className="input min-h-[120px]"
                      placeholder="Опишіть деталі..."
                    />
                 </div>

                 {/* Poll Management */}
                 {editingAd?.type === 'POLL' && (
                   <div className="p-4 bg-gray-900/50 rounded-xl border border-gray-800 space-y-3">
                      <label className="text-xs font-bold text-gray-500 uppercase">Варіанти відповіді</label>
                      <div className="space-y-2">
                        {editingAd.metadata?.options?.map((opt: any, idx: number) => (
                          <div key={idx} className="flex gap-2">
                             <input 
                               value={opt.text} 
                               onChange={(e) => {
                                 const opts = [...(editingAd?.metadata?.options || [])];
                                 opts[idx].text = e.target.value;
                                 setEditingAd(prev => prev ? ({ ...prev, metadata: { ...prev.metadata, options: opts } }) : null);
                               }}
                               className="input py-1 text-sm" 
                             />
                             <button onClick={() => {
                               const opts = (editingAd?.metadata?.options || []).filter((_: any, i: number) => i !== idx);
                               setEditingAd(prev => prev ? ({ ...prev, metadata: { ...prev.metadata, options: opts } }) : null);
                             }} className="text-red-500 text-xs px-2">✕</button>
                          </div>
                        ))}
                      </div>
                      <button 
                        onClick={() => {
                          const opts = [...(editingAd?.metadata?.options || []), { text: '', votes: 0 }];
                          setEditingAd(prev => prev ? ({ ...prev, metadata: { ...prev.metadata, options: opts } }) : null);
                        }}
                        className="text-xs text-indigo-400 hover:underline"
                      >
                        + Додати варіант
                      </button>
                   </div>
                 )}

                 <div className="space-y-2">
                    <label className="text-xs font-bold text-gray-500 uppercase px-1">Зображення</label>
                    <div className="flex items-center gap-4">
                       {editingAd?.imageUrl && (
                         <div className="relative w-20 h-20 rounded-lg overflow-hidden border border-gray-700">
                           <img src={editingAd.imageUrl} alt="Preview" className="w-full h-full object-cover" />
                           <button 
                             onClick={() => setEditingAd(prev => ({ ...prev, imageUrl: '' }))}
                             className="absolute inset-0 bg-black/50 opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center text-xs"
                           >
                             Видалити
                           </button>
                         </div>
                       )}
                       <label className="flex-1 border-2 border-dashed border-gray-800 rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer hover:border-indigo-500/50 hover:bg-indigo-500/5 transition-all">
                          {uploading ? (
                            <span className="animate-spin h-5 w-5 border-2 border-indigo-500 border-t-transparent rounded-full" />
                          ) : (
                            <>
                              <span className="text-2xl mb-1">🖼️</span>
                              <span className="text-xs text-gray-500">Натисніть для завантаження</span>
                            </>
                          )}
                          <input type="file" className="hidden" onChange={handleImageUpload} accept="image/*" />
                       </label>
                    </div>
                 </div>

                 <div className="flex gap-6 pt-2">
                    <label className="flex items-center gap-2 cursor-pointer group">
                       <input 
                         type="checkbox" 
                         checked={editingAd?.isPublished} 
                         onChange={(e) => setEditingAd(prev => ({ ...prev, isPublished: e.target.checked }))}
                         className="w-4 h-4 rounded border-gray-800 bg-gray-900 text-indigo-600 focus:ring-indigo-600"
                       />
                       <span className="text-sm text-gray-300 group-hover:text-white transition-colors">Опублікувати</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer group">
                       <input 
                         type="checkbox" 
                         checked={editingAd?.isPinned} 
                         onChange={(e) => setEditingAd(prev => ({ ...prev, isPinned: e.target.checked }))}
                         className="w-4 h-4 rounded border-gray-800 bg-gray-900 text-indigo-600 focus:ring-indigo-600"
                       />
                       <span className="text-sm text-gray-300 group-hover:text-white transition-colors">📌 Закріпити вгорі</span>
                    </label>
                 </div>
              </div>

              <div className="flex gap-4 pt-4">
                 <button 
                    onClick={() => { setIsModalOpen(false); setEditingAd(null); }}
                    className="btn-ghost flex-1"
                 >
                   Скасувати
                 </button>
                 <button 
                    onClick={handleSave} disabled={saving}
                    className="btn-primary flex-1"
                 >
                   {saving ? 'Зберігаємо...' : 'Зберегти оголошення'}
                 </button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
}
