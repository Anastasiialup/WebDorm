'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import toast from 'react-hot-toast';

interface Resident {
  id: string;
  name: string;
  email: string;
  phone: string;
  paymentStatus: 'PAID' | 'PENDING' | 'NO_CHARGES';
}

interface RoomData {
  id: string;
  number: string;
  capacity: number;
  occupancy: number;
  status: string;
  isFurnished: boolean;
  monthlyRate: number;
  area?: number;
  description?: string;
  dormitoryName: string;
  floorNumber: number;
  floorId: string;
  blockId?: string;
  blockNumber?: number;
  residents: Resident[];
}

interface Floor {
  id: string;
  number: number;
  dormitory: { name: string; type?: string };
  blocks?: { id: string; number: number }[];
}

export default function AdminRoomsPage() {
  const [rooms, setRooms] = useState<RoomData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [floors, setFloors] = useState<Floor[]>([]);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [dormitoryIdFilter, setDormitoryIdFilter] = useState('');
  const [floorIdFilter, setFloorIdFilter] = useState('');
  const take = 10;
  
  const [dormitories, setDormitories] = useState<{id: string, name: string}[]>([]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<RoomData | null>(null);
  const [formData, setFormData] = useState({
    number: '',
    capacity: 2,
    monthlyRate: 0,
    area: 0,
    description: '',
    status: 'AVAILABLE',
    isFurnished: false,
    floorId: '',
    blockId: '',
  });

  useEffect(() => {
    loadRooms();
  }, [search, statusFilter, page, dormitoryIdFilter, floorIdFilter]);

  useEffect(() => {
    loadFloors();
    loadDormitories();
  }, []);

  async function loadDormitories() {
    try {
      const res = await apiFetch<any[]>('api/dormitories', { cache: 'no-store' });
      setDormitories(res);
    } catch (e) {
      console.error(e);
    }
  }

  async function loadRooms() {
    setLoading(true);
    try {
      const query = new URLSearchParams();
      if (search) query.append('search', search);
      if (statusFilter) query.append('status', statusFilter);
      if (dormitoryIdFilter) query.append('dormitoryId', dormitoryIdFilter);
      if (floorIdFilter) query.append('floorId', floorIdFilter);
      query.append('skip', String(page * take));
      query.append('take', String(take));
      
      const res = await apiFetch<{ data: RoomData[], total: number }>(`api/admin/rooms?${query.toString()}`, { cache: 'no-store' });
      setRooms(res.data);
      setTotal(res.total);
    } catch (e) {
      toast.error('Помилка завантаження кімнат');
    } finally {
      setLoading(false);
    }
  }

  async function loadFloors() {
    try {
      const data = await apiFetch<Floor[]>('api/admin/rooms/meta/floors', { cache: 'no-store' });
      setFloors(data);
    } catch (e) {
      console.error('Failed to load floors', e);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (editingRoom) {
        await apiFetch(`api/admin/rooms/${editingRoom.id}`, {
          method: 'PATCH',
          body: formData,
        });
        toast.success('Кімнату оновлено');
      } else {
        await apiFetch('api/admin/rooms', {
          method: 'POST',
          body: formData,
        });
        toast.success('Кімнату додано');
      }
      setIsModalOpen(false);
      loadRooms();
    } catch (e) {
      toast.error('Помилка збереження');
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Видалити цю кімнату?')) return;
    try {
      await apiFetch(`api/admin/rooms/${id}`, { method: 'DELETE' });
      toast.success('Кімнату видалено');
      loadRooms();
    } catch (e) {
      toast.error('Помилка видалення');
    }
  }

  function openEdit(room: RoomData) {
    setEditingRoom(room);
    setFormData({
      number: room.number,
      capacity: room.capacity,
      monthlyRate: room.monthlyRate,
      area: room.area || 0,
      description: room.description || '',
      status: room.status,
      isFurnished: room.isFurnished || false,
      floorId: room.floorId || '',
      blockId: room.blockId || '',
    });
    setIsModalOpen(true);
  }

  function openAdd() {
    setEditingRoom(null);
    setFormData({
      number: '',
      capacity: 2,
      monthlyRate: 1200,
      area: 18,
      description: '',
      status: 'AVAILABLE',
      isFurnished: false,
      floorId: floors[0]?.id || '',
      blockId: '',
    });
    setIsModalOpen(true);
  }

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-7xl mx-auto space-y-6 animate-fade-in">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold gradient-text">Управління кімнатами</h1>
            <p className="text-gray-400">Перегляд, додавання та редагування номерного фонду</p>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={openAdd} className="btn-primary">+ Додати кімнату</button>
            <a href="/dashboard" className="btn-ghost">← Панель</a>
          </div>
        </div>

        {/* Filters */}
        <div className="card p-4 flex flex-col gap-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <input 
              type="text" 
              placeholder="Пошук за номером..." 
              className="input"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            />
            <select 
              className="input"
              value={dormitoryIdFilter}
              onChange={(e) => { setDormitoryIdFilter(e.target.value); setPage(0); }}
            >
              <option value="">Всі гуртожитки</option>
              {dormitories.map(d => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
            <select 
              className="input"
              value={floorIdFilter}
              onChange={(e) => { setFloorIdFilter(e.target.value); setPage(0); }}
            >
              <option value="">Всі поверхи</option>
              {floors
                .filter(f => !dormitoryIdFilter || f.dormitory.name === dormitories.find(d => d.id === dormitoryIdFilter)?.name)
                .map(f => (
                <option key={f.id} value={f.id}>{f.dormitory.name} — Поверх {f.number}</option>
              ))}
            </select>
            <select 
              className="input"
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
            >
              <option value="">Всі статуси</option>
              <option value="AVAILABLE">Вільна</option>
              <option value="OCCUPIED">Зайнята</option>
              <option value="FULL">Повна</option>
              <option value="MAINTENANCE">Ремонт</option>
            </select>
          </div>
          <div className="flex items-center justify-end text-sm text-gray-500">
            Всього кімнат: <span className="text-white font-bold ml-2">{total}</span>
          </div>
        </div>

        {/* Room Table */}
        <div className="webdorm-table-wrapper">
          <table className="webdorm-table">
            <thead>
              <tr>
                <th>Номер</th>
                <th>Гуртожиток / Поверх</th>
                <th>Завантаженість</th>
                <th>Комплектація</th>
                <th>Мешканці та оплата</th>
                <th>Статус</th>
                <th className="text-right">Дії</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="text-center py-20 text-gray-500">Завантаження...</td></tr>
              ) : rooms.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-20 text-gray-500">Нічого не знайдено</td></tr>
              ) : rooms.map((room) => (
                <tr key={room.id}>
                  <td>
                    <div className="font-bold text-gray-100 text-lg">№{room.number}</div>
                    <div className="text-xs text-gray-500">{room.area} м² • {room.monthlyRate} грн/міс</div>
                    {room.description && (
                      <div className="text-xs text-indigo-400/70 mt-1 max-w-[200px] truncate" title={room.description}>
                        📝 {room.description}
                      </div>
                    )}
                  </td>
                  <td>
                    <div className="text-sm font-medium">{room.dormitoryName}</div>
                    <div className="text-xs text-gray-500">Поверх {room.floorNumber}{room.blockNumber ? ` • Блок ${room.blockNumber}` : ''}</div>
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-gray-800 rounded-full overflow-hidden min-w-[60px]">
                        <div 
                          className={`h-full transition-all duration-500 ${
                            room.occupancy >= room.capacity ? 'bg-red-500' : 'bg-indigo-500'
                          }`}
                          style={{ width: `${(room.occupancy / room.capacity) * 100}%` }}
                        />
                      </div>
                      <span className="text-xs font-bold">{room.occupancy}/{room.capacity}</span>
                    </div>
                  </td>
                  <td>
                    {room.isFurnished ? (
                      <span className="badge badge-green">Мебльована</span>
                    ) : (
                      <span className="badge badge-gray">Без меблів</span>
                    )}
                  </td>
                  <td>
                    <div className="space-y-2">
                      {room.residents.length > 0 ? (
                        room.residents.map(res => (
                          <div key={res.id} className="flex items-center justify-between gap-4 bg-black/20 p-2 rounded-lg border border-white/5">
                            <div className="text-xs">
                              <div className="font-bold text-gray-200">{res.name}</div>
                              <div className="text-[10px] text-gray-500">{res.phone}</div>
                            </div>
                            <span className={`badge ${
                              res.paymentStatus === 'PAID' ? 'badge-green' : 
                              res.paymentStatus === 'PENDING' ? 'badge-yellow' : 'badge-red'
                            }`}>
                              {res.paymentStatus === 'PAID' ? 'Оплачено' : 
                               res.paymentStatus === 'PENDING' ? 'Борг' : 'Немає рахунку'}
                            </span>
                          </div>
                        ))
                      ) : (
                        <span className="text-xs text-gray-600 italic">Порожньо</span>
                      )}
                    </div>
                  </td>
                  <td>
                    {(() => {
                      const actualStatus = room.status === 'MAINTENANCE' ? 'MAINTENANCE' 
                        : (room.occupancy >= room.capacity ? 'FULL' 
                        : (room.occupancy > 0 ? 'OCCUPIED' : 'AVAILABLE'));
                      return (
                        <span className={`badge ${
                          actualStatus === 'AVAILABLE' ? 'badge-green' :
                          actualStatus === 'OCCUPIED' ? 'badge-blue' :
                          actualStatus === 'FULL' ? 'badge-purple' : 'badge-red'
                        }`}>
                          {actualStatus === 'AVAILABLE' ? 'Вільна' :
                           actualStatus === 'OCCUPIED' ? 'Зайнята' :
                           actualStatus === 'FULL' ? 'Повна' : 'Ремонт'}
                        </span>
                      );
                    })()}
                  </td>
                  <td className="text-right">
                    <div className="flex justify-end gap-2">
                      <button onClick={() => openEdit(room)} className="p-2 hover:bg-gray-800 rounded-lg text-indigo-400 transition-colors" title="Редагувати">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                      </button>
                      <button onClick={() => handleDelete(room.id)} className="p-2 hover:bg-red-500/10 rounded-lg text-red-500 transition-colors" title="Видалити">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="card w-full max-w-lg p-6 space-y-6 shadow-2xl overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between border-b border-gray-800 pb-4">
              <h2 className="text-2xl font-bold">{editingRoom ? 'Редагувати кімнату' : 'Додати нову кімнату'}</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-500 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Номер кімнати</label>
                  <input 
                    required 
                    type="text" 
                    className="input" 
                    value={formData.number}
                    onChange={(e) => setFormData({...formData, number: e.target.value})}
                  />
                </div>
                <div>
                  <label className="label">Місткість (осіб)</label>
                  <input 
                    required 
                    type="number" 
                    className="input" 
                    value={formData.capacity}
                    onChange={(e) => setFormData({...formData, capacity: parseInt(e.target.value)})}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Вартість (грн/міс)</label>
                  <input 
                    required 
                    type="number" 
                    className="input" 
                    value={formData.monthlyRate}
                    onChange={(e) => setFormData({...formData, monthlyRate: parseFloat(e.target.value)})}
                  />
                </div>
                <div>
                  <label className="label">Площа (м²)</label>
                  <input 
                    type="number" 
                    className="input" 
                    value={formData.area}
                    onChange={(e) => setFormData({...formData, area: parseFloat(e.target.value)})}
                  />
                </div>
              </div>

              {!editingRoom && (
                <div>
                  <label className="label">Поверх</label>
                  <select 
                    required 
                    className="input"
                    value={formData.floorId}
                    onChange={(e) => setFormData({...formData, floorId: e.target.value, blockId: ''})}
                  >
                    <option value="">Оберіть поверх</option>
                    {floors.map(f => (
                      <option key={f.id} value={f.id}>{f.dormitory.name} — Поверх {f.number}</option>
                    ))}
                  </select>
                </div>
              )}

              {formData.floorId && floors.find(f => f.id === formData.floorId)?.dormitory?.type === 'блочний' && (
                <div>
                  <label className="label text-purple-400">Блок</label>
                  <select 
                    className="input border-purple-500/30 focus:border-purple-500"
                    value={formData.blockId}
                    onChange={(e) => setFormData({...formData, blockId: e.target.value})}
                  >
                    <option value="">Без блоку</option>
                    {floors.find(f => f.id === formData.floorId)?.blocks?.map(b => (
                      <option key={b.id} value={b.id}>Блок {b.number}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="label">Статус</label>
                <select 
                  className="input"
                  value={formData.status}
                  onChange={(e) => setFormData({...formData, status: e.target.value})}
                >
                  <option value="AVAILABLE">Вільна</option>
                  <option value="OCCUPIED">Зайнята</option>
                  <option value="FULL">Повна</option>
                  <option value="MAINTENANCE">Ремонт</option>
                </select>
              </div>

              <div>
                <label className="flex items-center gap-2 cursor-pointer p-4 border border-gray-800 rounded-xl hover:bg-gray-800/50">
                  <input type="checkbox" checked={formData.isFurnished} onChange={e => setFormData({...formData, isFurnished: e.target.checked})} className="rounded bg-gray-900 border-gray-700 text-indigo-500 focus:ring-indigo-500" />
                  <span className="text-sm font-medium">Кімната повністю мебльована</span>
                </label>
              </div>

              <div>
                <label className="label">Опис / Коментар</label>
                <textarea 
                  className="input min-h-[80px]"
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  placeholder="Особливості кімнати, стан ремонту тощо..."
                />
              </div>

              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn-secondary flex-1">Скасувати</button>
                <button type="submit" className="btn-primary flex-1">Зберегти</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
