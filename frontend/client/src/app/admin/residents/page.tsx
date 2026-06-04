'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import toast from 'react-hot-toast';

interface ResidentData {
  id: string;
  firstName: string;
  lastName: string;
  patronymic: string;
  email: string;
  phone: string;
  roomNumber: string;
  paymentStatus: string;
  applicationStatus: string;
  isActive: boolean;
  checkInDate: string | null;
  paidUntil: string | null;
  checkOutDate: string | null;
  hasBenefits: boolean;
  warningsCount: number;
}

const appStatusLabels: Record<string, string> = {
  PENDING: 'ОЧІКУЄ',
  APPROVED: 'СХВАЛЕНО',
  REJECTED: 'ВІДХИЛЕНО',
  'NO_DATA': 'НЕМАЄ ДАНИХ'
};

const payStatusLabels: Record<string, string> = {
  PENDING: 'ОЧІКУЄ',
  PAID: 'ОПЛАЧЕНО',
  OVERDUE: 'ПРОСТРОЧЕНО',
  'NO_DATA': 'НЕМАЄ ДАНИХ'
};

function formatRoom(roomStr: string) {
  if (!roomStr) return '—';
  return roomStr
    .replace('Гуртожиток ', 'Г')
    .replace(' ЖПУ', '');
}

export default function AdminResidentsPage() {
  const [residents, setResidents] = useState<ResidentData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [dormitoryIdFilter, setDormitoryIdFilter] = useState('');
  const [dormitories, setDormitories] = useState<{id: string, name: string}[]>([]);
  const take = 10;

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<ResidentData>>({});
  
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addForm, setAddForm] = useState({ email: '', firstName: '', lastName: '', patronymic: '', role: 'STUDENT', passwordHash: 'default123' }); 

  const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
  const [selectedResident, setSelectedResident] = useState<ResidentData | null>(null);
  const [rooms, setRooms] = useState<any[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [customCheckInDate, setCustomCheckInDate] = useState(new Date().toISOString().substring(0, 10));
  const [customCheckOutDate, setCustomCheckOutDate] = useState('');

  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [historyResident, setHistoryResident] = useState<ResidentData | null>(null);
  const [residentCharges, setResidentCharges] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [isWarningsModalOpen, setIsWarningsModalOpen] = useState(false);
  const [warningsResident, setWarningsResident] = useState<ResidentData | null>(null);
  const [residentWarnings, setResidentWarnings] = useState<any[]>([]);
  const [loadingWarnings, setLoadingWarnings] = useState(false);
  const [newWarningReason, setNewWarningReason] = useState('');

  useEffect(() => {
    load();
  }, [page, search, dormitoryIdFilter]);

  useEffect(() => {
    loadDormitories();
  }, []);

  async function loadDormitories() {
    try {
      const res = await apiFetch<any[]>('api/dormitories');
      setDormitories(res);
    } catch (e) {
      console.error(e);
    }
  }

  useEffect(() => {
    if (isMoveModalOpen) {
      loadRooms();
    }
  }, [isMoveModalOpen]);

  async function loadRooms() {
    try {
      const res = await apiFetch<{data: any[]}>(`api/admin/rooms?take=1000`);
      // Filter rooms that have space
      const available = res.data.filter(r => r.occupancy < r.capacity || (selectedResident?.roomNumber.includes(r.number)));
      setRooms(available);
    } catch (e) {
      toast.error('Помилка завантаження кімнат');
    }
  }

  async function loadResidentHistory(resident: ResidentData) {
    setHistoryResident(resident);
    setIsHistoryModalOpen(true);
    setLoadingHistory(true);
    try {
      const res = await apiFetch<{ charges: any[] }>(`api/finance/student/${resident.id}`);
      setResidentCharges(res.charges || []);
    } catch (e) {
      toast.error('Помилка завантаження рахунків');
    } finally {
      setLoadingHistory(false);
    }
  }

  async function handleTogglePaidHistory(chargeId: string, currentPaidStatus: boolean) {
    try {
      await apiFetch(`api/finance/${chargeId}`, {
        method: 'PATCH',
        body: { isPaid: !currentPaidStatus },
      });
      toast.success('Статус оновлено');
      if (historyResident) {
        const res = await apiFetch<{ charges: any[] }>(`api/finance/student/${historyResident.id}`);
        setResidentCharges(res.charges || []);
      }
      load();
    } catch (e) {
      toast.error('Помилка оновлення');
    }
  }

  async function loadWarnings(resident: ResidentData) {
    setWarningsResident(resident);
    setIsWarningsModalOpen(true);
    setLoadingWarnings(true);
    try {
      const res = await apiFetch<any[]>(`api/admin/users/residents/${resident.id}/warnings`);
      setResidentWarnings(res || []);
    } catch (e) {
      toast.error('Помилка завантаження попереджень');
    } finally {
      setLoadingWarnings(false);
    }
  }

  async function handleAddWarning() {
    if (!newWarningReason.trim() || !warningsResident) return;
    try {
      await apiFetch(`api/admin/users/residents/${warningsResident.id}/warnings`, {
        method: 'POST',
        body: { reason: newWarningReason },
      });
      toast.success('Попередження додано');
      setNewWarningReason('');
      loadWarnings(warningsResident);
      load(); // Reload main table to update warningsCount
    } catch (e) {
      toast.error('Помилка додавання попередження');
    }
  }

  async function load() {
    setLoading(true);
    try {
      const skip = page * take;
      const query = new URLSearchParams();
      query.append('skip', String(skip));
      query.append('take', String(take));
      if (search) query.append('search', search);
      if (dormitoryIdFilter) query.append('dormitoryId', dormitoryIdFilter);

      const res = await apiFetch<{data: ResidentData[], total: number}>(`api/admin/users/residents?${query.toString()}`);
      setResidents(res.data);
      setTotal(res.total);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdate(id: string) {
    try {
      await apiFetch(`api/admin/users/${id}`, {
        method: 'PATCH',
        body: editForm,
      });
      setEditingId(null);
      toast.success('Дані успішно оновлено');
      load();
    } catch (e) {
      toast.error('Помилка оновлення');
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Видалити цього мешканця назавжди?')) return;
    try {
      await apiFetch(`api/admin/users/${id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      toast.error('Помилка видалення');
    }
  }

  async function handleAdd() {
    try {
      await apiFetch(`api/admin/users`, {
        method: 'POST',
        body: addForm,
      });
      setIsAddModalOpen(false);
      load();
    } catch (e) {
      toast.error('Помилка створення');
    }
  }

  async function handleAssignRoom() {
    if (!selectedResident) return;
    try {
      await apiFetch(`api/admin/users/${selectedResident.id}/assign-room`, {
        method: 'POST',
        body: { 
          roomId: selectedRoomId || null,
          checkInDate: selectedRoomId ? customCheckInDate : undefined,
          checkOutDate: customCheckOutDate || undefined
        },
      });
      setIsMoveModalOpen(false);
      toast.success('Мешканця успішно переселено');
      load();
    } catch (e) {
      toast.error('Помилка переселення');
    }
  }

  const totalPages = Math.ceil(total / take);

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-7xl mx-auto space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold gradient-text">Керування мешканцями</h1>
            <p className="text-gray-400">Список усіх студентів та статус їхнього поселення</p>
          </div>
          <div className="flex gap-4">
             <button onClick={() => setIsAddModalOpen(true)} className="btn-primary">+ Додати мешканця</button>
             <a href="/dashboard" className="btn-ghost">← Панель керування</a>
          </div>
        </div>

        <div className="card p-6 flex flex-col gap-4">
          {/* Controls */}
           <div className="flex gap-4 items-center justify-between">
             <div className="flex gap-4 items-center flex-1">
               <input 
                 type="text" 
                 placeholder="Пошук за ПІБ або Email..." 
                 value={search}
                 onChange={(e) => { setSearch(e.target.value); setPage(0); }}
                 className="input max-w-sm"
               />
               <select 
                 className="input max-w-[200px]"
                 value={dormitoryIdFilter}
                 onChange={(e) => { setDormitoryIdFilter(e.target.value); setPage(0); }}
               >
                 <option value="">Всі гуртожитки</option>
                 {dormitories.map(d => (
                   <option key={d.id} value={d.id}>{d.name}</option>
                 ))}
               </select>
             </div>
             <div className="text-sm text-gray-400 shrink-0">
               Всього записів: <span className="font-bold text-white">{total}</span>
             </div>
          </div>

          {/* Table */}
          <div className="webdorm-table-wrapper">
             <table className="webdorm-table">
                <thead>
                   <tr>
                      <th className="w-1/4">Студент</th>
                      <th>Контакти</th>
                      <th>Кімната</th>
                      <th>Проживання</th>
                      <th>Фінанси (Оплачено до)</th>
                      <th>Статуси</th>
                      <th className="text-right">Дії</th>
                   </tr>
                </thead>
                <tbody>
                   {loading && residents.length === 0 ? (
                     <tr><td colSpan={8} className="text-center py-10">Завантаження...</td></tr>
                   ) : residents.length === 0 ? (
                     <tr><td colSpan={8} className="text-center py-10 text-gray-500">Нічого не знайдено</td></tr>
                   ) : residents.map((r) => (
                     <tr key={r.id}>
                        <td>
                          {editingId === r.id ? (
                            <div className="flex gap-1 flex-col">
                               <input className="input py-1 text-xs" value={editForm.firstName ?? r.firstName} onChange={e => setEditForm({...editForm, firstName: e.target.value})} placeholder="Ім'я" />
                               <input className="input py-1 text-xs" value={editForm.patronymic ?? r.patronymic} onChange={e => setEditForm({...editForm, patronymic: e.target.value})} placeholder="По батькові" />
                               <input className="input py-1 text-xs" value={editForm.lastName ?? r.lastName} onChange={e => setEditForm({...editForm, lastName: e.target.value})} placeholder="Прізвище" />
                            </div>
                          ) : (
                            <div>
                               <div className="font-bold text-gray-100 flex items-center flex-wrap gap-2">
                                 <span>{r.firstName} {r.patronymic} {r.lastName}</span>
                                 {r.warningsCount > 0 && r.warningsCount < 3 && (
                                   <span className="text-[10px] bg-amber-500/20 text-amber-500 px-1.5 py-0.5 rounded border border-amber-500/30">
                                     ⚠️ {r.warningsCount}
                                   </span>
                                 )}
                                 {r.warningsCount >= 3 && (
                                   <span className="text-[10px] bg-red-500/20 text-red-500 px-1.5 py-0.5 rounded border border-red-500/30 animate-pulse">
                                     🚨 Кандидат на виселення
                                   </span>
                                 )}
                               </div>
                            </div>
                          )}
                        </td>
                        <td>
                           {editingId === r.id ? (
                             <div className="flex gap-1 flex-col">
                                <input className="input py-1 text-xs" value={editForm.email ?? r.email} onChange={e => setEditForm({...editForm, email: e.target.value})} placeholder="Email" />
                                <input className="input py-1 text-xs" value={editForm.phone ?? r.phone} onChange={e => setEditForm({...editForm, phone: e.target.value})} placeholder="Phone" />
                             </div>
                           ) : (
                             <div>
                                <div className="text-sm text-gray-300">{r.email}</div>
                                <div className="text-xs text-gray-500">{r.phone || '-'}</div>
                             </div>
                           )}
                        </td>
                        <td><span className="badge badge-gray">{formatRoom(r.roomNumber)}</span></td>
                         <td>
                            {editingId === r.id ? (
                              <div className="flex gap-2 flex-col">
                                <label className="text-[10px] text-gray-500">Заселення:</label>
                                <input 
                                  type="date"
                                  className="input py-1 text-xs mb-1" 
                                  value={editForm.checkInDate ? editForm.checkInDate.substring(0, 10) : (r.checkInDate ? r.checkInDate.substring(0, 10) : '')} 
                                  onChange={e => setEditForm({...editForm, checkInDate: e.target.value})} 
                                />
                                <label className="text-[10px] text-gray-500">Виселення:</label>
                                <input 
                                  type="date"
                                  className="input py-1 text-xs" 
                                  value={editForm.checkOutDate ? editForm.checkOutDate.substring(0, 10) : (r.checkOutDate ? r.checkOutDate.substring(0, 10) : '')} 
                                  onChange={e => setEditForm({...editForm, checkOutDate: e.target.value})} 
                                />
                              </div>
                            ) : (
                              <div>
                                <div className="text-xs text-gray-300">
                                  <span className="text-gray-500">З: </span>{r.checkInDate ? new Date(r.checkInDate).toLocaleDateString('uk-UA') : '—'}
                                </div>
                                <div className="text-xs text-gray-300">
                                  <span className="text-gray-500">По: </span>{r.checkOutDate ? new Date(r.checkOutDate).toLocaleDateString('uk-UA') : '—'}
                                </div>
                              </div>
                            )}
                         </td>
                        <td>
                           {editingId === r.id ? (
                             <div className="flex gap-2 flex-col">
                                <label className="flex items-center gap-1.5 text-xs text-gray-300 cursor-pointer">
                                  <input 
                                    type="checkbox" 
                                    checked={editForm.hasBenefits ?? r.hasBenefits} 
                                    onChange={e => setEditForm({...editForm, hasBenefits: e.target.checked})}
                                    className="rounded border-gray-700 bg-gray-800 text-indigo-500"
                                  />
                                  Пільги (50%)
                                </label>
                                <input 
                                  type="date"
                                  className="input py-1 text-xs" 
                                  value={editForm.paidUntil ? editForm.paidUntil.substring(0, 10) : (r.paidUntil ? r.paidUntil.substring(0, 10) : '')} 
                                  onChange={e => setEditForm({...editForm, paidUntil: e.target.value})} 
                                />
                             </div>
                           ) : (
                             <div>
                                <div className="text-xs">{r.hasBenefits ? '🟢 Пільги (50%)' : '🔴 Без пільг'}</div>
                                <div className="text-[10px] text-gray-400 mt-1">
                                  До:{' '}
                                  <span className="font-semibold text-gray-300">
                                    {r.paidUntil ? new Date(r.paidUntil).toLocaleDateString('uk-UA') : 'немає'}
                                  </span>
                                </div>
                             </div>
                           )}
                        </td>
                        <td>
                           <div className="flex flex-col gap-1 items-start">
                             <span className={`badge text-[10px] ${r.paymentStatus === 'PAID' ? 'badge-green' : r.paymentStatus === 'PENDING' ? 'badge-yellow' : 'badge-red'}`} title="Статус оплати">
                               💰 {payStatusLabels[r.paymentStatus] || r.paymentStatus}
                             </span>
                             <span className={`badge text-[10px] ${r.applicationStatus === 'APPROVED' ? 'badge-green' : r.applicationStatus === 'PENDING' ? 'badge-yellow' : 'badge-red'}`} title="Статус заяви">
                               📄 {appStatusLabels[r.applicationStatus] || r.applicationStatus}
                             </span>
                           </div>
                        </td>
                        <td className="text-right">
                           {editingId === r.id ? (
                             <div className="flex gap-2 justify-end">
                                <button onClick={() => handleUpdate(r.id)} className="text-green-400 hover:text-green-300 text-xs font-bold">Зберегти</button>
                                <button onClick={() => setEditingId(null)} className="text-gray-400 hover:text-gray-300 text-xs">Скасувати</button>
                             </div>
                           ) : (
                             <div className="flex gap-2 justify-end">
                                 <button 
                                   disabled={r.applicationStatus !== 'APPROVED'}
                                   onClick={() => {
                                     setSelectedResident(r);
                                     setCustomCheckInDate(r.checkInDate ? r.checkInDate.substring(0, 10) : new Date().toISOString().substring(0, 10));
                                     setCustomCheckOutDate(r.checkOutDate ? r.checkOutDate.substring(0, 10) : '');
                                     setIsMoveModalOpen(true);
                                   }} 
                                   className={`text-xs font-bold transition-colors ${
                                     r.applicationStatus === 'APPROVED' 
                                       ? 'text-amber-400 hover:text-amber-300' 
                                       : 'text-gray-600 cursor-not-allowed opacity-50'
                                   }`}
                                   title={r.applicationStatus !== 'APPROVED' ? 'Поселення можливе лише після схвалення заяви' : undefined}
                                 >
                                   {r.roomNumber && r.roomNumber !== 'Не заселено' ? 'Переселити' : 'Поселити'}
                                 </button>
                                <button onClick={() => loadWarnings(r)} className="text-orange-400 hover:text-orange-300 text-xs font-bold" title="Попередження">Попередження</button>
                                <button onClick={() => loadResidentHistory(r)} className="text-emerald-400 hover:text-emerald-300 text-xs font-bold" title="Історія рахунків">Рахунки</button>
                                <button onClick={() => { setEditingId(r.id); setEditForm({}); }} className="text-indigo-400 hover:text-indigo-300 text-xs">Редагувати</button>
                                <button onClick={() => handleDelete(r.id)} className="text-red-400 hover:text-red-300 text-xs">Видалити</button>
                             </div>
                           )}
                        </td>
                     </tr>
                   ))}
                </tbody>
             </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex justify-center gap-2 mt-4">
              <button disabled={page === 0} onClick={() => setPage(p => p - 1)} className="btn-ghost px-3 py-1 bg-gray-800/50">Попередня</button>
              <span className="px-4 py-1 text-sm flex items-center text-gray-400">Сторінка {page + 1} з {totalPages}</span>
              <button disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)} className="btn-ghost px-3 py-1 bg-gray-800/50">Наступна</button>
            </div>
          )}
        </div>
      </div>

      {/* Add Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
           <div className="card w-full max-w-md p-6 space-y-4">
              <h2 className="text-xl font-bold">Додати студента</h2>
              <input className="input" placeholder="Email" value={addForm.email} onChange={e => setAddForm({...addForm, email: e.target.value})} />
              <input className="input" placeholder="Ім'я" value={addForm.firstName} onChange={e => setAddForm({...addForm, firstName: e.target.value})} />
              <input className="input" placeholder="По батькові" value={addForm.patronymic} onChange={e => setAddForm({...addForm, patronymic: e.target.value})} />
              <input className="input" placeholder="Прізвище" value={addForm.lastName} onChange={e => setAddForm({...addForm, lastName: e.target.value})} />
              <div className="flex gap-2 pt-4">
                 <button onClick={() => setIsAddModalOpen(false)} className="btn-ghost flex-1">Скасувати</button>
                 <button onClick={handleAdd} className="btn-primary flex-1">Створити</button>
              </div>
           </div>
        </div>
      )}

      {/* Move/Assign Room Modal */}
      {isMoveModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
           <div className="card w-full max-w-md p-8 space-y-6 animate-slide-up">
              <div className="text-center space-y-2">
                 <div className="text-4xl">🏢</div>
                 <h2 className="text-xl font-bold text-gray-100">Поселення студента</h2>
                 <p className="text-sm text-gray-400">
                    Оберіть кімнату для {selectedResident?.firstName} {selectedResident?.lastName}
                 </p>
              </div>

              <div className="space-y-4">
                 <div className="space-y-1">
                    <label className="text-xs font-bold text-gray-500 uppercase px-1">Доступні кімнати</label>
                    <select 
                      className="input"
                      value={selectedRoomId}
                      onChange={(e) => setSelectedRoomId(e.target.value)}
                    >
                       <option value="">-- Не заселяти / Виселити --</option>
                       {rooms.map(room => (
                         <option key={room.id} value={room.id}>
                            {room.dormitoryName} — Кімн. {room.number} ({room.occupancy}/{room.capacity} місць)
                         </option>
                       ))}
                    </select>
                 </div>
                 
                 {selectedRoomId && (
                    <>
                       <div className="space-y-1">
                          <label className="text-xs font-bold text-gray-500 uppercase px-1">Дата заселення</label>
                          <input 
                            type="date"
                            className="input text-gray-300 bg-gray-900 border-gray-800"
                            value={customCheckInDate}
                            onChange={(e) => setCustomCheckInDate(e.target.value)}
                          />
                       </div>
                       <div className="space-y-1 mt-4">
                          <label className="text-xs font-bold text-gray-500 uppercase px-1">Дата виселення (необов'язково)</label>
                          <input 
                            type="date"
                            className="input text-gray-300 bg-gray-900 border-gray-800"
                            value={customCheckOutDate}
                            onChange={(e) => setCustomCheckOutDate(e.target.value)}
                          />
                       </div>
                       <div className="p-4 bg-indigo-500/5 border border-indigo-500/20 rounded-xl mt-4">
                          <div className="flex items-center gap-3">
                             <div className="text-xl">ℹ️</div>
                             <div className="text-xs text-gray-300">
                                Кімната розрахована на {rooms.find(r => r.id === selectedRoomId)?.capacity} мешканців. 
                                Поточна заповненість: {rooms.find(r => r.id === selectedRoomId)?.occupancy}
                             </div>
                          </div>
                       </div>
                     </>
                  )}
                  
                  {!selectedRoomId && (
                     <div className="space-y-1 mt-4">
                        <label className="text-xs font-bold text-gray-500 uppercase px-1">Дата виселення (необов'язково)</label>
                        <input 
                          type="date"
                          className="input text-gray-300 bg-gray-900 border-gray-800"
                          value={customCheckOutDate}
                          onChange={(e) => setCustomCheckOutDate(e.target.value)}
                        />
                     </div>
                  )}
               </div>

              <div className="flex gap-4 pt-2">
                 <button 
                   onClick={() => { setIsMoveModalOpen(false); setSelectedRoomId(''); }} 
                   className="btn-ghost flex-1"
                 >
                    Скасувати
                 </button>
                 <button 
                   onClick={handleAssignRoom}
                   className="btn-primary flex-1"
                 >
                    Підтвердити
                 </button>
              </div>
           </div>
        </div>
      )}

      {/* Resident Billing History Modal */}
      {isHistoryModalOpen && historyResident && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
           <div className="card w-full max-w-2xl p-8 space-y-6 shadow-2xl animate-slide-up overflow-y-auto max-h-[90vh]">
              <div className="flex justify-between items-center border-b border-gray-805 pb-4">
                 <div>
                    <h2 className="text-xl font-bold text-gray-100">📋 Особиста справа: {historyResident.firstName} {historyResident.lastName}</h2>
                    <p className="text-xs text-gray-400 mt-1">{historyResident.email} | {historyResident.phone || 'немає телефону'}</p>
                 </div>
                 <button 
                   onClick={() => { setIsHistoryModalOpen(false); setHistoryResident(null); }}
                   className="text-gray-500 hover:text-white text-lg cursor-pointer"
                 >
                    ✕
                 </button>
              </div>

              {/* Resident Quick Info */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-gray-900/40 rounded-xl border border-gray-800 text-xs">
                 <div>
                    <span className="text-gray-550 block text-[10px] uppercase font-bold text-gray-500">Кімната</span>
                    <span className="font-bold text-white">{formatRoom(historyResident.roomNumber)}</span>
                 </div>
                 <div>
                    <span className="text-gray-550 block text-[10px] uppercase font-bold text-gray-500">Пільги</span>
                    <span className="font-bold text-white">{historyResident.hasBenefits ? 'Є (50%)' : 'Немає'}</span>
                 </div>
                 <div>
                    <span className="text-gray-550 block text-[10px] uppercase font-bold text-gray-500">Статус заяви</span>
                    <span className="font-bold text-white">{appStatusLabels[historyResident.applicationStatus] || historyResident.applicationStatus}</span>
                 </div>
                 <div>
                    <span className="text-gray-550 block text-[10px] uppercase font-bold text-gray-500">Оплачено до</span>
                    <span className="font-bold text-white">
                       {historyResident.paidUntil ? new Date(historyResident.paidUntil).toLocaleDateString('uk-UA') : 'немає даних'}
                    </span>
                 </div>
              </div>

              {/* Charges History List */}
              <div className="space-y-4">
                 <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wide">Історія рахунків та оплат</h3>
                 {loadingHistory ? (
                    <div className="text-center py-8 text-gray-500 text-sm">Завантаження рахунків...</div>
                 ) : residentCharges.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 text-sm italic">Не знайдено жодного виписаного рахунку.</div>
                 ) : (
                    <div className="overflow-hidden border border-gray-800 rounded-xl">
                       <table className="w-full text-left border-collapse text-xs">
                          <thead>
                             <tr className="bg-gray-900 border-b border-gray-800 text-gray-400 font-semibold">
                                <th className="px-4 py-3">Призначення / Період</th>
                                <th className="px-4 py-3">Сума</th>
                                <th className="px-4 py-3">Термін</th>
                                <th className="px-4 py-3">Статус</th>
                                <th className="px-4 py-3 text-right">Дія</th>
                             </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-850">
                             {residentCharges.map((charge) => {
                                const isOverdue = !charge.isPaid && new Date(charge.dueDate) < new Date();
                                return (
                                   <tr key={charge.id} className="hover:bg-indigo-950/10 bg-gray-950/20">
                                      <td className="px-4 py-3">
                                         <div className="font-bold text-gray-200">{charge.description || 'Рахунок'}</div>
                                         {charge.period && <div className="text-[10px] text-indigo-400 font-mono font-bold">Період: {charge.period}</div>}
                                      </td>
                                      <td className="px-4 py-3 font-bold text-white">{charge.amount} ₴</td>
                                      <td className="px-4 py-3 text-gray-400">{new Date(charge.dueDate).toLocaleDateString('uk-UA')}</td>
                                      <td className="px-4 py-3">
                                         {charge.isPaid ? (
                                            <span className="badge badge-green">Сплачено</span>
                                         ) : isOverdue ? (
                                            <span className="badge badge-red font-bold">Борг</span>
                                         ) : (
                                            <span className="badge badge-yellow">Очікує</span>
                                         )}
                                      </td>
                                      <td className="px-4 py-3 text-right">
                                         <button
                                           onClick={() => handleTogglePaidHistory(charge.id, charge.isPaid)}
                                           className={`px-2.5 py-1 rounded text-[10px] font-bold transition-all cursor-pointer ${
                                             charge.isPaid
                                               ? 'bg-amber-600/20 hover:bg-amber-600 text-amber-300 hover:text-white border border-amber-500/20'
                                               : 'bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/20'
                                           }`}
                                         >
                                            {charge.isPaid ? 'Відмінити' : 'Оплачено'}
                                         </button>
                                      </td>
                                   </tr>
                                );
                             })}
                          </tbody>
                       </table>
                    </div>
                 )}
              </div>

              <div className="pt-4 border-t border-gray-800 flex justify-end">
                 <button 
                   onClick={() => { setIsHistoryModalOpen(false); setHistoryResident(null); }}
                   className="btn-secondary text-xs"
                 >
                    Закрити
                 </button>
              </div>
           </div>
        </div>
      )}

      {/* Warnings Modal */}
      {isWarningsModalOpen && warningsResident && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
           <div className="card w-full max-w-2xl p-8 space-y-6 shadow-2xl animate-slide-up overflow-y-auto max-h-[90vh]">
              <div className="flex justify-between items-center border-b border-gray-805 pb-4">
                 <div>
                    <h2 className="text-xl font-bold text-gray-100">⚠️ Попередження: {warningsResident.firstName} {warningsResident.lastName}</h2>
                    <p className="text-xs text-gray-400 mt-1">Кількість: {residentWarnings.length} {residentWarnings.length >= 3 && <span className="text-red-500 font-bold ml-2">🚨 Кандидат на виселення!</span>}</p>
                 </div>
                 <button 
                   onClick={() => { setIsWarningsModalOpen(false); setWarningsResident(null); }}
                   className="text-gray-500 hover:text-white text-lg cursor-pointer"
                 >
                    ✕
                 </button>
              </div>

              <div className="space-y-4">
                 <div className="flex gap-2">
                    <input
                      type="text"
                      className="input flex-1"
                      placeholder="Причина попередження..."
                      value={newWarningReason}
                      onChange={e => setNewWarningReason(e.target.value)}
                    />
                    <button onClick={handleAddWarning} disabled={!newWarningReason.trim()} className="btn-primary shrink-0">
                       Додати
                    </button>
                 </div>

                 <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wide mt-6">Історія попереджень</h3>
                 {loadingWarnings ? (
                    <div className="text-center py-8 text-gray-500 text-sm">Завантаження...</div>
                 ) : residentWarnings.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 text-sm italic">Немає жодного попередження.</div>
                 ) : (
                    <div className="space-y-2">
                       {residentWarnings.map((w, idx) => (
                          <div key={w.id} className="p-3 bg-gray-900/50 border border-gray-800 rounded-lg">
                             <div className="flex justify-between items-start">
                                <div className="font-bold text-gray-200">
                                   <span className="text-orange-500 mr-2">#{residentWarnings.length - idx}</span>
                                   {w.reason}
                                </div>
                                <div className="text-[10px] text-gray-500 text-right shrink-0 min-w-[120px]">
                                   <div>{new Date(w.issuedAt).toLocaleString('uk-UA')}</div>
                                   <div>Видав(ла): {w.issuedBy?.firstName} {w.issuedBy?.lastName}</div>
                                </div>
                             </div>
                          </div>
                       ))}
                    </div>
                 )}
              </div>
           </div>
        </div>
      )}
    </div>
  );
}
