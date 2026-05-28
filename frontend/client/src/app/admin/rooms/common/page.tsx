'use client';

import { useState, useEffect, useRef } from 'react';
import { apiFetch } from '@/lib/api';
import toast from 'react-hot-toast';

interface CommonRoom {
  id: string;
  name: string;
  description: string;
  capacity: number;
  openTime: string;
  closeTime: string;
  availableDays: string; // "1,2,3,4,5"
  photoUrl: string;
  isActive: boolean;
  dormitoryId?: string;
  dormitory?: { name: string };
}

export default function AdminCommonRoomsPage() {
  const [rooms, setRooms] = useState<CommonRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<CommonRoom | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [dormitories, setDormitories] = useState<{id: string, name: string}[]>([]);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    capacity: 10,
    openTime: '08:00',
    closeTime: '22:00',
    availableDays: '1,2,3,4,5,6,0',
    photoUrl: '',
    isActive: true,
    dormitoryId: '',
  });

  useEffect(() => {
    loadRooms();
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

  async function loadRooms() {
    setLoading(true);
    try {
      const res = await apiFetch<CommonRoom[]>('api/common-rooms');
      setRooms(res);
    } catch (e) {
      toast.error('Помилка завантаження спільних приміщень');
    } finally {
      setLoading(false);
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch<{ url: string }>('api/upload/common-room-image', {
        method: 'POST',
        body: fd,
      });
      setFormData(prev => ({ ...prev, photoUrl: res.url }));
      toast.success('Фото завантажено');
    } catch (err: any) {
      toast.error(err.message || 'Помилка завантаження фото');
      console.error(err);
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (editingRoom) {
        await apiFetch(`api/common-rooms/${editingRoom.id}`, {
          method: 'PATCH',
          body: formData,
        });
        toast.success('Приміщення оновлено');
      } else {
        await apiFetch('api/common-rooms', {
          method: 'POST',
          body: formData,
        });
        toast.success('Приміщення додано');
      }
      setIsModalOpen(false);
      loadRooms();
    } catch (e) {
      toast.error('Помилка збереження');
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Видалити це приміщення?')) return;
    try {
      await apiFetch(`api/common-rooms/${id}`, { method: 'DELETE' });
      toast.success('Приміщення видалено');
      loadRooms();
    } catch (e) {
      toast.error('Помилка видалення');
    }
  }

  function openEdit(room: CommonRoom) {
    setEditingRoom(room);
    setFormData({
      name: room.name,
      description: room.description || '',
      capacity: room.capacity,
      openTime: room.openTime || '08:00',
      closeTime: room.closeTime || '22:00',
      availableDays: room.availableDays || '1,2,3,4,5,6,0',
      photoUrl: room.photoUrl || '',
      isActive: room.isActive,
      dormitoryId: room.dormitoryId || '',
    });
    setIsModalOpen(true);
  }

  function openAdd() {
    setEditingRoom(null);
    setFormData({
      name: '',
      description: '',
      capacity: 10,
      openTime: '08:00',
      closeTime: '22:00',
      availableDays: '1,2,3,4,5,6,0',
      photoUrl: '',
      isActive: true,
      dormitoryId: '',
    });
    setIsModalOpen(true);
  }

  // Helper for available days
  const daysOfWeek = [
    { value: '1', label: 'Пн' },
    { value: '2', label: 'Вт' },
    { value: '3', label: 'Ср' },
    { value: '4', label: 'Чт' },
    { value: '5', label: 'Пт' },
    { value: '6', label: 'Сб' },
    { value: '0', label: 'Нд' },
  ];

  function toggleDay(dayVal: string) {
    const currentDays = formData.availableDays ? formData.availableDays.split(',') : [];
    if (currentDays.includes(dayVal)) {
      setFormData({ ...formData, availableDays: currentDays.filter(d => d !== dayVal).join(',') });
    } else {
      setFormData({ ...formData, availableDays: [...currentDays, dayVal].join(',') });
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-7xl mx-auto space-y-6 animate-fade-in">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold gradient-text">Спільні приміщення</h1>
            <p className="text-gray-400">Спортзали, пральні, кімнати відпочинку тощо</p>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={openAdd} className="btn-primary">+ Додати приміщення</button>
            <a href="/admin/rooms" className="btn-ghost">← Житлові кімнати</a>
          </div>
        </div>

        {/* List of common rooms */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {loading ? (
            <div className="col-span-3 text-center py-20 text-gray-500">Завантаження...</div>
          ) : rooms.length === 0 ? (
            <div className="col-span-3 text-center py-20 text-gray-500 card">Немає доданих приміщень</div>
          ) : (
            rooms.map(room => (
              <div key={room.id} className="card overflow-hidden group">
                <div className="h-48 bg-gray-800 relative">
                  {room.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={room.photoUrl} alt={room.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-4xl">📸</div>
                  )}
                  <div className="absolute top-2 right-2 flex gap-2">
                    <button onClick={() => openEdit(room)} className="p-2 bg-black/60 hover:bg-indigo-500 rounded-lg text-white transition-colors">
                      ✏️
                    </button>
                    <button onClick={() => handleDelete(room.id)} className="p-2 bg-black/60 hover:bg-red-500 rounded-lg text-white transition-colors">
                      🗑️
                    </button>
                  </div>
                </div>
                <div className="p-5">
                  <div className="flex items-start justify-between mb-2">
                    <h3 className="font-bold text-lg text-white">{room.name}</h3>
                    <div className="flex flex-col items-end gap-1">
                      <span className={`badge ${room.isActive ? 'badge-green' : 'badge-red'}`}>
                        {room.isActive ? 'Активно' : 'Закрито'}
                      </span>
                    </div>
                  </div>
                  {room.dormitory && (
                    <div className="text-xs text-indigo-300 font-medium mb-2 flex items-center gap-1">
                      <span>📍</span> {room.dormitory.name}
                    </div>
                  )}
                  <p className="text-sm text-gray-400 mb-4 line-clamp-2">{room.description || 'Немає опису'}</p>
                  
                  <div className="space-y-2 text-sm text-gray-300">
                    <div className="flex items-center gap-2">
                      <span>👥</span> Місткість: <strong>{room.capacity} осіб</strong>
                    </div>
                    <div className="flex items-center gap-2">
                      <span>🕒</span> Часи роботи: <strong>{room.openTime} - {room.closeTime}</strong>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="card w-full max-w-2xl p-6 space-y-6 shadow-2xl overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between border-b border-gray-800 pb-4">
              <h2 className="text-2xl font-bold">{editingRoom ? 'Редагувати приміщення' : 'Додати нову кімнату'}</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-500 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              
              {/* Photo Upload */}
              <div className="flex flex-col items-center justify-center border-2 border-dashed border-gray-700 rounded-xl p-6 bg-gray-900/50">
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileChange} 
                  accept="image/*" 
                  className="hidden" 
                />
                {formData.photoUrl ? (
                  <div className="relative group rounded-lg overflow-hidden w-full h-48 cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={formData.photoUrl} alt="Room" className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-black/40">
                      <span className="btn-primary text-sm">Змінити фото</span>
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => fileInputRef.current?.click()} className="btn-secondary" disabled={uploadingImage}>
                    {uploadingImage ? 'Завантаження...' : '📷 Завантажити фото'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Назва приміщення</label>
                  <input required type="text" className="input" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="Спортзал, Пральня..." />
                </div>
                <div>
                  <label className="label">Гуртожиток</label>
                  <select className="input" value={formData.dormitoryId} onChange={e => setFormData({...formData, dormitoryId: e.target.value})}>
                    <option value="">Спільне (всі гуртожитки)</option>
                    {dormitories.map(d => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="label">Місткість (осіб)</label>
                <input required type="number" className="input" value={formData.capacity} onChange={e => setFormData({...formData, capacity: parseInt(e.target.value)})} />
              </div>

              <div>
                <label className="label">Опис</label>
                <textarea className="input" rows={3} value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} placeholder="Додаткова інформація..." />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Відкриття</label>
                  <input type="time" className="input" value={formData.openTime} onChange={e => setFormData({...formData, openTime: e.target.value})} />
                </div>
                <div>
                  <label className="label">Закриття</label>
                  <input type="time" className="input" value={formData.closeTime} onChange={e => setFormData({...formData, closeTime: e.target.value})} />
                </div>
              </div>

              <div>
                <label className="label mb-2">Робочі дні</label>
                <div className="flex gap-2 flex-wrap">
                  {daysOfWeek.map(day => {
                    const isActive = (formData.availableDays || '').split(',').includes(day.value);
                    return (
                      <button 
                        key={day.value}
                        type="button" 
                        onClick={() => toggleDay(day.value)}
                        className={`px-4 py-2 rounded-lg font-medium text-sm transition-colors ${isActive ? 'bg-indigo-500 text-white' : 'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}
                      >
                        {day.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <input type="checkbox" id="isActive" checked={formData.isActive} onChange={e => setFormData({...formData, isActive: e.target.checked})} className="w-5 h-5 rounded border-gray-700 bg-gray-900 text-indigo-500 focus:ring-indigo-500 focus:ring-offset-gray-900" />
                <label htmlFor="isActive" className="text-gray-200 font-medium cursor-pointer">Приміщення відкрито для бронювання</label>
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
