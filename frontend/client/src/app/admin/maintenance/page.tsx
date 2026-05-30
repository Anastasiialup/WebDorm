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
  roomId?: string;
  room?: { number: string, floor: { dormitory: { name: string } } };
  requestedBy: { firstName: string, lastName: string, phone: string, email: string };
  assignedTo?: { firstName: string, lastName: string };
}

export default function AdminMaintenancePage() {
  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [dormitories, setDormitories] = useState<{id: string, name: string}[]>([]);
  const [preferences, setPreferences] = useState({ notifyViaTelegram: false, notifyViaEmail: false });
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>(''); 
  const [filterDorm, setFilterDorm] = useState<string>(''); 
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const take = 10;
  
  const [selectedRequest, setSelectedRequest] = useState<MaintenanceRequest | null>(null);
  const [noteForm, setNoteForm] = useState('');
  const [statusForm, setStatusForm] = useState('');

  useEffect(() => {
    loadDorms();
    loadPreferences();
  }, []);

  useEffect(() => {
    load();
  }, [filterStatus, filterDorm, page]);

  async function loadPreferences() {
    try {
      const me = await apiFetch<any>('api/auth/me');
      setPreferences({
        notifyViaTelegram: me.notifyViaTelegram || false,
        notifyViaEmail: me.notifyViaEmail || false,
      });
    } catch (e) {
      console.error(e);
    }
  }

  async function togglePreference(field: 'notifyViaTelegram' | 'notifyViaEmail') {
    const newValue = !preferences[field];
    try {
      await apiFetch('api/notifications/preferences', {
        method: 'PATCH',
        body: { [field]: newValue },
      });
      setPreferences(prev => ({ ...prev, [field]: newValue }));
      toast.success('Налаштування збережено');
    } catch (e) {
      toast.error('Помилка збереження налаштувань');
    }
  }

  async function loadDorms() {
    try {
      const data = await apiFetch<any[]>(`api/dormitories?t=${Date.now()}`);
      setDormitories(data);
    } catch (e) {
      console.error(e);
    }
  }

  async function load() {
    setLoading(true);
    try {
      const skip = page * take;
      let url = `api/maintenance?t=${Date.now()}&skip=${skip}&take=${take}&`;
      if (filterStatus) url += `status=${filterStatus}&`;
      if (filterDorm) url += `dormitoryId=${filterDorm}&`;
      
      const data = await apiFetch<{data: MaintenanceRequest[], total: number}>(url);
      setRequests(data.data || []);
      setTotal(data.total || 0);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function handleAssignToMe(id: string) {
    try {
      await apiFetch(`api/maintenance/${id}`, {
        method: 'PATCH',
        body: { assignToMe: true },
      });
      load();
    } catch (e) {
      toast.error('Помилка призначення');
    }
  }

  async function handleUpdateStatus() {
    if (!selectedRequest) return;
    try {
      await apiFetch(`api/maintenance/${selectedRequest.id}`, {
        method: 'PATCH',
        body: { status: statusForm, adminNote: noteForm },
      });
      setSelectedRequest(null);
      load();
    } catch (e) {
      toast.error('Помилка оновлення');
    }
  }

  async function handleDeleteRequest() {
    if (!selectedRequest) return;
    if (!confirm('Видалити цю заявку назавжди?')) return;
    try {
      await apiFetch(`api/maintenance/${selectedRequest.id}`, { method: 'DELETE' });
      toast.success('Заявку видалено');
      setSelectedRequest(null);
      load();
    } catch (e) {
      toast.error('Помилка видалення');
    }
  }

  function openModal(req: MaintenanceRequest) {
    setSelectedRequest(req);
    setNoteForm(req.adminNote || '');
    setStatusForm(req.status);
  }

  const priorityColors = {
    LOW: 'badge-gray',
    MEDIUM: 'badge-blue',
    HIGH: 'badge-yellow',
    URGENT: 'badge-red',
  };

  const statusColors = {
    OPEN: 'bg-gray-800 text-gray-300',
    IN_PROGRESS: 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30',
    RESOLVED: 'bg-green-500/20 text-green-400 border border-green-500/30',
    CLOSED: 'bg-gray-900 text-gray-500 border border-gray-800',
  };

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-7xl mx-auto space-y-6 animate-fade-in">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold gradient-text">Технічні заявки</h1>
            <p className="text-gray-400">Керування запитами на ремонт від студентів</p>
          </div>
          <div className="flex flex-col items-end gap-2 bg-gray-900/50 p-3 rounded-xl border border-gray-800">
             <span className="text-xs text-gray-400 font-bold uppercase tracking-wider">Отримувати сповіщення</span>
             <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer group">
                  <input type="checkbox" checked={preferences.notifyViaEmail} onChange={() => togglePreference('notifyViaEmail')} className="w-4 h-4 rounded border-gray-700 bg-gray-800 text-indigo-500 focus:ring-indigo-500/20" />
                  <span className="text-sm font-medium text-gray-300 group-hover:text-white transition-colors">📧 Email</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer group">
                  <input type="checkbox" checked={preferences.notifyViaTelegram} onChange={() => togglePreference('notifyViaTelegram')} className="w-4 h-4 rounded border-gray-700 bg-gray-800 text-indigo-500 focus:ring-indigo-500/20" />
                  <span className="text-sm font-medium text-gray-300 group-hover:text-white transition-colors">✈️ Telegram</span>
                </label>
             </div>
          </div>
        </div>
        <div className="flex items-center justify-end">
          <div className="flex gap-4">
             <select 
               className="input py-2" 
               value={filterStatus} 
               onChange={e => setFilterStatus(e.target.value)}
             >
                <option value="">Всі статуси</option>
                <option value="OPEN">Очікують</option>
                <option value="IN_PROGRESS">В процесі</option>
                <option value="RESOLVED">Вирішені</option>
                <option value="CLOSED">Закриті</option>
             </select>
             <select 
               className="input py-2" 
               value={filterDorm} 
               onChange={e => { setFilterDorm(e.target.value); setPage(0); }}
             >
                <option value="">Всі гуртожитки</option>
                {dormitories.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
             </select>
             <a href="/dashboard" className="btn-ghost">← Панель керування</a>
          </div>
        </div>

        <div className="grid gap-4">
           {loading ? (
             <div className="text-center p-10 text-gray-500">Завантаження...</div>
           ) : requests.length === 0 ? (
             <div className="card p-10 text-center text-gray-500">Заявок не знайдено.</div>
           ) : (
             requests.map(req => (
               <div key={req.id} className="card p-6 flex flex-col md:flex-row gap-6 hover:border-gray-700 transition-colors cursor-pointer" onClick={() => openModal(req)}>
                  {/* Left Col: Core Info */}
                  <div className="flex-1 space-y-2">
                     <div className="flex items-center gap-3 mb-2">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-black uppercase ${statusColors[req.status]}`}>
                          {req.status === 'OPEN' ? 'Очікує' : req.status === 'IN_PROGRESS' ? 'В процесі' : req.status === 'RESOLVED' ? 'Вирішено' : 'Закрито'}
                        </span>
                        <span className={`badge ${priorityColors[req.priority]}`}>Пріоритет: {req.priority === 'LOW' ? 'Низький' : req.priority === 'MEDIUM' ? 'Середній' : req.priority === 'HIGH' ? 'Високий' : 'Терміново'}</span>
                        <span className="text-xs text-gray-500 font-medium">{new Date(req.createdAt).toLocaleString()}</span>
                     </div>
                     <h3 className="text-xl font-bold text-gray-100">{req.title}</h3>
                     <p className="text-sm text-gray-400 line-clamp-2">{req.description}</p>
                  </div>

                  {/* Right Col: Meta & Actions */}
                  <div className="flex flex-col gap-3 min-w-[250px] border-l border-gray-800 pl-6">
                     <div className="text-sm">
                        <div className="text-gray-500 text-xs font-bold uppercase mb-1">Студент</div>
                        <div className="font-medium text-gray-200">{req.requestedBy.firstName} {req.requestedBy.lastName}</div>
                        <div className="text-xs text-indigo-300 font-bold">
                           {req.room ? `${req.room.floor.dormitory.name} - Кімн. ${req.room.number}` : 'Кімната не вказана'}
                        </div>
                        <div className="text-xs text-gray-500 mt-1">{req.requestedBy.phone || req.requestedBy.email}</div>
                     </div>

                     <div className="text-sm mt-2">
                        <div className="text-gray-500 text-xs font-bold uppercase mb-1">Виконавець</div>
                        {req.assignedTo ? (
                          <div className="font-medium text-gray-300">👨‍🔧 {req.assignedTo.firstName} {req.assignedTo.lastName}</div>
                        ) : (
                          <button 
                            onClick={(e) => { e.stopPropagation(); handleAssignToMe(req.id); }}
                            className="btn-secondary py-1 px-3 text-xs w-full"
                          >
                            Взяти в роботу
                          </button>
                        )}
                     </div>
                  </div>
               </div>
             ))
           )}
        </div>

        {/* Pagination */}
        {Math.ceil(total / take) > 1 && (
           <div className="flex justify-center gap-2 mt-4">
             <button disabled={page === 0} onClick={() => setPage(p => p - 1)} className="btn-ghost px-3 py-1 bg-gray-800/50">Попередня</button>
             <span className="px-4 py-1 text-sm flex items-center text-gray-400">Сторінка {page + 1} з {Math.ceil(total / take)}</span>
             <button disabled={page >= Math.ceil(total / take) - 1} onClick={() => setPage(p => p + 1)} className="btn-ghost px-3 py-1 bg-gray-800/50">Наступна</button>
           </div>
        )}
      </div>

      {/* Detail & Edit Modal */}
      {selectedRequest && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 animate-fade-in" onClick={() => setSelectedRequest(null)}>
           <div className="card w-full max-w-2xl p-0 overflow-hidden flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>
              
              <div className="p-6 border-b border-gray-800 flex justify-between items-start bg-gray-900/50">
                 <div>
                    <div className="flex gap-2 items-center mb-2">
                       <span className={`text-[10px] px-2 py-0.5 rounded-full font-black uppercase ${statusColors[selectedRequest.status]}`}>
                         {selectedRequest.status.replace('_', ' ')}
                       </span>
                       <span className="text-xs text-gray-500">{new Date(selectedRequest.createdAt).toLocaleString()}</span>
                    </div>
                    <h2 className="text-2xl font-bold text-gray-100">{selectedRequest.title}</h2>
                 </div>
                 <button onClick={() => setSelectedRequest(null)} className="text-gray-500 hover:text-white p-2">✕</button>
              </div>

              <div className="p-6 overflow-y-auto space-y-6">
                 <div>
                    <label className="text-xs font-bold text-gray-500 uppercase block mb-2">Опис проблеми</label>
                    <p className="text-gray-300 bg-gray-900/50 p-4 rounded-xl border border-gray-800 whitespace-pre-wrap leading-relaxed">
                      {selectedRequest.description}
                    </p>
                 </div>

                 <div className="grid grid-cols-2 gap-4">
                    <div className="bg-gray-900/30 p-4 rounded-xl border border-gray-800">
                       <label className="text-xs font-bold text-gray-500 uppercase block mb-1">Клієнт (Студент)</label>
                       <div className="font-bold text-gray-200">{selectedRequest.requestedBy.firstName} {selectedRequest.requestedBy.lastName}</div>
                       <div className="text-sm text-gray-400 mt-1">{selectedRequest.requestedBy.phone || selectedRequest.requestedBy.email}</div>
                       <div className="text-sm text-indigo-400 font-bold mt-2">
                          📍 {selectedRequest.room ? `${selectedRequest.room.floor.dormitory.name} - Кімн. ${selectedRequest.room.number}` : 'Невідомо'}
                       </div>
                    </div>
                    
                    <div className="bg-gray-900/30 p-4 rounded-xl border border-gray-800">
                       <label className="text-xs font-bold text-gray-500 uppercase block mb-2">Статус заявки</label>
                       <select 
                         className="input py-2 font-bold"
                         value={statusForm}
                         onChange={e => setStatusForm(e.target.value)}
                       >
                         <option value="OPEN">Очікує (OPEN)</option>
                         <option value="IN_PROGRESS">В процесі (IN PROGRESS)</option>
                         <option value="RESOLVED">Вирішено (RESOLVED)</option>
                         <option value="CLOSED">Закрито (CLOSED)</option>
                       </select>
                    </div>
                 </div>

                 <div>
                    <label className="text-xs font-bold text-gray-500 uppercase block mb-2">Коментар майстра (бачить студент)</label>
                    <textarea 
                      className="input min-h-[100px]"
                      placeholder="Опишіть що було зроблено або коли ви прийдете..."
                      value={noteForm}
                      onChange={e => setNoteForm(e.target.value)}
                    />
                 </div>
              </div>

              <div className="p-6 border-t border-gray-800 bg-gray-900/50 flex justify-between gap-3">
                 <button onClick={handleDeleteRequest} className="btn-secondary text-red-500 border-red-500/30 hover:bg-red-500/10">Видалити заявку</button>
                 <div className="flex gap-3">
                   <button onClick={() => setSelectedRequest(null)} className="btn-ghost">Скасувати</button>
                   <button onClick={handleUpdateStatus} className="btn-primary">Зберегти зміни</button>
                 </div>
              </div>

           </div>
        </div>
      )}
    </div>
  );
}
