'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import toast from 'react-hot-toast';

interface UserData {
  firstName: string;
  lastName: string;
  patronymic: string;
  phone: string;
  email: string;
  address: string;
  bio?: string;
  role?: string;
}

export default function ProfileForm() {
  const [data, setData] = useState<UserData>({
    firstName: '',
    lastName: '',
    patronymic: '',
    phone: '',
    email: '',
    address: '',
    bio: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function loadData() {
      try {
        const user = await apiFetch<UserData>('api/upload/me');
        setData({
          firstName: user.firstName || '',
          lastName: user.lastName || '',
          patronymic: user.patronymic || '',
          phone: user.phone || '',
          email: user.email || '',
          address: user.address || '',
          bio: user.bio || '',
          role: user.role || 'STUDENT',
        });
      } catch (err: any) {
        toast.error(err.message || 'Failed to load user data');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  async function handleSave() {
    setSaving(true);
    try {
      await apiFetch('api/upload/profile', {
        method: 'PATCH',
        body: {
          firstName: data.firstName,
          lastName: data.lastName,
          patronymic: data.patronymic,
          phone: data.phone,
          address: data.address,
          bio: data.bio,
        },
      });
      toast.success('Зміни збережено!');
    } catch (err: any) {
      toast.error(err.message || 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="animate-pulse space-y-4">
    <div className="h-10 bg-gray-800 rounded-xl" />
    <div className="h-10 bg-gray-800 rounded-xl" />
    <div className="h-10 bg-gray-800 rounded-xl" />
  </div>;

  return (
    <div className="w-full space-y-4 text-left">
      <div className="space-y-1">
        <label className="text-xs text-gray-500 font-semibold uppercase px-1">Email (не змінюється)</label>
        <input 
          type="email" 
          value={data.email} 
          disabled 
          className="input opacity-60 cursor-not-allowed bg-gray-900/50" 
        />
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="space-y-1">
          <label className="text-xs text-gray-500 font-semibold uppercase px-1">Ім'я</label>
          <input 
            type="text" 
            value={data.firstName} 
            onChange={(e) => setData({ ...data, firstName: e.target.value })}
            className="input" 
            placeholder="Введіть ім'я"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-gray-500 font-semibold uppercase px-1">По батькові</label>
          <input 
            type="text" 
            value={data.patronymic} 
            onChange={(e) => setData({ ...data, patronymic: e.target.value })}
            className="input" 
            placeholder="Введіть по батькові"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-gray-500 font-semibold uppercase px-1">Прізвище</label>
          <input 
            type="text" 
            value={data.lastName} 
            onChange={(e) => setData({ ...data, lastName: e.target.value })}
            className="input" 
            placeholder="Введіть прізвище"
          />
        </div>
      </div>

      <div className="space-y-1">
        <label className="text-xs text-gray-500 font-semibold uppercase px-1">Телефон</label>
        <input 
          type="tel" 
          value={data.phone} 
          onChange={(e) => setData({ ...data, phone: e.target.value })}
          className="input" 
          placeholder="+380..."
        />
      </div>

      <div className="space-y-1">
        <label className="text-xs text-gray-500 font-semibold uppercase px-1">Адреса (Місто, Вулиця, Номер)</label>
        <input 
          type="text" 
          value={data.address} 
          onChange={(e) => setData({ ...data, address: e.target.value })}
          className="input" 
          placeholder="Київ, вул. Шевченка, 12"
        />
      </div>

      {data.role && data.role !== 'STUDENT' && (
        <div className="space-y-1">
          <label className="text-xs text-gray-500 font-semibold uppercase px-1">Про себе (Короткий опис для студентів)</label>
          <textarea 
            value={data.bio} 
            onChange={(e) => setData({ ...data, bio: e.target.value })}
            className="input min-h-[80px]" 
            placeholder="Я майстер Петренко Іван, спеціалізуюсь на ремонті..."
          />
        </div>
      )}

      <button 
        onClick={handleSave} 
        disabled={saving}
        className="btn-primary w-full mt-4"
      >
        {saving ? 'Збереження...' : 'Зберегти зміни'}
      </button>
    </div>
  );
}
