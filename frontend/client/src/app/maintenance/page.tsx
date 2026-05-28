'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import toast from 'react-hot-toast';

interface MaintenanceRequest {
  id: string;
  title: string;
  description: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  createdAt: string;
  adminNote?: string;
  assignedTo?: { firstName: string, lastName: string, phone: string };
}

interface MasterData {
  id: string;
  firstName: string;
  lastName: string;
  patronymic: string;
  phone: string;
  email: string;
  bio?: string;
  avatarUrl?: string;
}

export default function MaintenanceStudentPage() {
  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [masters, setMasters] = useState<MasterData[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [form, setForm] = useState({ title: '', description: '', priority: 'MEDIUM' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [reqs, msts] = await Promise.all([
        apiFetch<MaintenanceRequest[]>('api/maintenance/my'),
        apiFetch<MasterData[]>('api/maintenance/masters')
      ]);
      setRequests(reqs);
      setMasters(msts);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch('api/maintenance', {
        method: 'POST',
        body: form,
      });
      setForm({ title: '', description: '', priority: 'MEDIUM' });
      toast.success('Заявку успішно відправлено!');
      loadData();
    } catch (err: any) {
      toast.error(err.message || 'Помилка відправки');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 p-6 md:p-12">
      <div className="max-w-6xl mx-auto space-y-10 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-black gradient-text tracking-tighter">ТЕХНІЧНІ ЗАЯВКИ</h1>
            <p className="text-gray-400 mt-2 font-medium">Виклик майстра та відстеження статусу ремонту</p>
          </div>
          <a href="/dashboard" className="btn-ghost">← Назад</a>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Main Content: Form & History */}
          <div className="lg:col-span-2 space-y-8">
             
             {/* Submit Form */}
             <div className="card p-6 border-indigo-500/30 ring-1 ring-indigo-500/10 shadow-lg shadow-indigo-500/5">
                <h2 className="text-xl font-bold mb-4 flex items-center gap-2"><span>🔧</span> Нова заявка</h2>
                <form onSubmit={handleSubmit} className="space-y-4">
                   <div>
                     <label className="label">Що зламалося?</label>
                     <input required className="input" value={form.title} onChange={e => setForm({...form, title: e.target.value})} placeholder="Коротко про проблему (наприклад: Тікає кран)" />
                   </div>
                   <div>
                     <label className="label">Детальний опис</label>
                     <textarea required className="input min-h-[100px]" value={form.description} onChange={e => setForm({...form, description: e.target.value})} placeholder="Опишіть проблему детальніше..." />
                   </div>
                   <div>
                     <label className="label">Пріоритет</label>
                     <select className="input" value={form.priority} onChange={e => setForm({...form, priority: e.target.value})}>
                       <option value="LOW">Низький (Не терміново)</option>
                       <option value="MEDIUM">Середній (Бажано найближчим часом)</option>
                       <option value="HIGH">Високий (Створює дискомфорт)</option>
                       <option value="URGENT">Екстрений (Аварія, затоплення тощо)</option>
                     </select>
                   </div>
                   <button type="submit" disabled={submitting} className="btn-primary w-full">{submitting ? 'Відправка...' : 'Відправити заявку'}</button>
                </form>
             </div>

             {/* History */}
             <div className="space-y-4">
               <h2 className="text-xl font-bold border-b border-gray-800 pb-2">Історія заявок</h2>
               {loading ? (
                 <div className="text-center p-10 text-gray-500">Завантаження...</div>
               ) : requests.length === 0 ? (
                 <div className="text-center p-10 card bg-gray-900/30 text-gray-500">У вас ще немає створених заявок.</div>
               ) : (
                 <div className="space-y-3">
                   {requests.map(req => (
                     <div key={req.id} className="card p-5 space-y-3">
                        <div className="flex justify-between items-start">
                           <div>
                             <h3 className="font-bold text-gray-100">{req.title}</h3>
                             <div className="text-xs text-gray-500">{new Date(req.createdAt).toLocaleString()}</div>
                           </div>
                           <span className={`badge ${
                             req.status === 'OPEN' ? 'badge-gray' :
                             req.status === 'IN_PROGRESS' ? 'badge-yellow' :
                             'badge-green'
                           }`}>
                             {req.status === 'OPEN' ? 'Очікує' : req.status === 'IN_PROGRESS' ? 'В процесі' : 'Вирішено'}
                           </span>
                        </div>
                        <p className="text-sm text-gray-300">{req.description}</p>
                        
                        {(req.assignedTo || req.adminNote) && (
                          <div className="mt-4 pt-3 border-t border-gray-800/50 bg-gray-900/30 -mx-5 px-5 pb-2">
                             {req.assignedTo && (
                               <div className="text-xs text-gray-400 mb-2">
                                 👨‍🔧 Призначено майстра: <span className="font-bold text-gray-200">{req.assignedTo.firstName} {req.assignedTo.lastName}</span> {req.assignedTo.phone && `(${req.assignedTo.phone})`}
                               </div>
                             )}
                             {req.adminNote && (
                               <div className="text-sm text-indigo-300 bg-indigo-500/10 p-3 rounded-xl border border-indigo-500/20">
                                 <strong className="text-xs uppercase block mb-1">Коментар від майстра:</strong>
                                 {req.adminNote}
                               </div>
                             )}
                          </div>
                        )}
                     </div>
                   ))}
                 </div>
               )}
             </div>

          </div>

          {/* Sidebar: Masters Info */}
          <div className="space-y-4">
             <h2 className="text-xl font-bold flex items-center gap-2 border-b border-gray-800 pb-2"><span>👨‍🔧</span> Наші майстри</h2>
             {loading ? (
               <div className="text-center p-10 text-gray-500">Завантаження...</div>
             ) : masters.length === 0 ? (
               <div className="text-center p-10 card bg-gray-900/30 text-gray-500">Інформація про майстрів відсутня.</div>
             ) : (
               <div className="space-y-4">
                 {masters.map(master => (
                   <div key={master.id} className="card p-5 relative overflow-hidden group">
                      <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500 opacity-50 group-hover:opacity-100 transition-opacity" />
                      <div className="flex items-center gap-4 mb-3">
                         <div className="w-12 h-12 rounded-full bg-gray-800 border-2 border-gray-700 overflow-hidden shrink-0">
                            {master.avatarUrl ? <img src={master.avatarUrl} alt="Master" className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center text-xl">👤</div>}
                         </div>
                         <div>
                            <div className="font-bold text-gray-100">{master.firstName} {master.patronymic} {master.lastName}</div>
                            <div className="text-xs font-black uppercase text-indigo-400">МАЙСТЕР</div>
                         </div>
                      </div>
                      
                      {master.bio && (
                        <p className="text-sm text-gray-300 mb-4 bg-gray-900/50 p-3 rounded-xl border border-gray-800/50 italic">"{master.bio}"</p>
                      )}
                      
                      <div className="flex flex-col gap-1 text-sm text-gray-400 bg-black/20 p-3 rounded-xl border border-white/5">
                         {master.phone && <div className="flex items-center gap-2"><span>📞</span> <a href={`tel:${master.phone}`} className="hover:text-white transition-colors font-medium">{master.phone}</a></div>}
                         {master.email && <div className="flex items-center gap-2"><span>✉️</span> <a href={`mailto:${master.email}`} className="hover:text-white transition-colors">{master.email}</a></div>}
                      </div>
                   </div>
                 ))}
               </div>
             )}
          </div>

        </div>
      </div>
    </div>
  );
}
