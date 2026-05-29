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
  hasBenefits: boolean;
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
  const take = 10;

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<ResidentData>>({});
  
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addForm, setAddForm] = useState({ email: '', firstName: '', lastName: '', patronymic: '', role: 'STUDENT', passwordHash: 'default123' }); 

  const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
  const [selectedResident, setSelectedResident] = useState<ResidentData | null>(null);
  const [rooms, setRooms] = useState<any[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');

  useEffect(() => {
    load();
  }, [page, search]);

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

  async function load() {
    setLoading(true);
    try {
      const skip = page * take;
      const res = await apiFetch<{data: ResidentData[], total: number}>(`api/admin/users/residents?skip=${skip}&take=${take}&search=${encodeURIComponent(search)}`);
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
        body: { roomId: selectedRoomId || null },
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
             <input 
               type="text" 
               placeholder="Пошук за ПІБ або Email..." 
               value={search}
               onChange={(e) => { setSearch(e.target.value); setPage(0); }}
               className="input max-w-sm"
             />
             <div className="text-sm text-gray-400">
               Всього записів: <span className="font-bold text-white">{total}</span>
             </div>
          </div>

          {/* Table */}
          <div className="webdorm-table-wrapper">
             <table className="webdorm-table">
                <thead>
                   <tr>
                      <th>ПІБ (Ім'я, По батькові, Прізвище)</th>
                      <th>Email / Телефон</th>
                      <th>Кімната</th>
                      <th>Дата заселення</th>
                      <th>Пільги / Оплачено до</th>
                      <th>Оплата</th>
                      <th>Заява</th>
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
                               <div className="font-bold text-gray-100">{r.firstName} {r.patronymic} {r.lastName}</div>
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
                           {r.checkInDate ? (
                             <span className="text-xs text-gray-300">{new Date(r.checkInDate).toLocaleDateString('uk-UA')}</span>
                           ) : (
                             <span className="text-xs text-gray-500">—</span>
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
                                <div className="text-xs">{r.hasBenefits ? '🟢 Є пільги (50%)' : '🔴 Без пільг'}</div>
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
                           <span className={`badge ${r.paymentStatus === 'PAID' ? 'badge-green' : r.paymentStatus === 'PENDING' ? 'badge-yellow' : 'badge-red'}`}>
                             {payStatusLabels[r.paymentStatus] || r.paymentStatus}
                           </span>
                        </td>
                        <td>
                           <span className={`badge ${r.applicationStatus === 'APPROVED' ? 'badge-green' : r.applicationStatus === 'PENDING' ? 'badge-yellow' : 'badge-red'}`}>
                             {appStatusLabels[r.applicationStatus] || r.applicationStatus}
                           </span>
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
                                  onClick={() => {
                                    setSelectedResident(r);
                                    setIsMoveModalOpen(true);
                                  }} 
                                  className="text-amber-400 hover:text-amber-300 text-xs font-bold"
                                >
                                  Поселити
                                </button>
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
                   <div className="p-4 bg-indigo-500/5 border border-indigo-500/20 rounded-xl">
                      <div className="flex items-center gap-3">
                         <div className="text-xl">ℹ️</div>
                         <div className="text-xs text-gray-300">
                            Кімната розрахована на {rooms.find(r => r.id === selectedRoomId)?.capacity} мешканців. 
                            Поточна заповненість: {rooms.find(r => r.id === selectedRoomId)?.occupancy}
                         </div>
                      </div>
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
    </div>
  );
}
