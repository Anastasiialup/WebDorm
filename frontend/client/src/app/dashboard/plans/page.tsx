'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import toast from 'react-hot-toast';
import { useSession } from 'next-auth/react';

interface Room {
  id: string;
  number: string;
  capacity: number;
  status: string;
  isFurnished: boolean;
}

interface Floor {
  id: string;
  number: number;
  description: string | null;
  staffRoomsCount: number;
  restroomsCount: number;
  showersCount: number;
  kitchensCount: number;
  otherRoomsInfo: string | null;
  fireExtinguisherLocation: string | null;
  rooms: Room[];
}

interface Dormitory {
  id: string;
  name: string;
  address: string;
  type?: string;
  planDocumentUrl: string | null;
  planPhotos: string[];
  hasShelter: boolean;
  shelterLocation: string | null;
  shelterMapUrl: string | null;
  hasFirstAidStation: boolean;
  firstAidStationLocation: string | null;
  floors: Floor[];
}

export default function PlansPage() {
  const { data: session } = useSession();
  const [dorms, setDorms] = useState<Dormitory[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeDormId, setActiveDormId] = useState<string>('');
  
  const role = session?.user?.role;
  const isAdmin = role === 'ADMIN';

  useEffect(() => {
    loadPlans();
  }, []);

  async function loadPlans() {
    setLoading(true);
    try {
      const res = await apiFetch<Dormitory[]>('api/dormitories/plans');
      setDorms(res);
      if (res.length > 0) {
        setActiveDormId(res[0].id);
      }
    } catch (e) {
      toast.error('Помилка завантаження планів');
    } finally {
      setLoading(false);
    }
  }

  const activeDorm = dorms.find(d => d.id === activeDormId);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 p-8 flex items-center justify-center">
        <div className="text-gray-500">Завантаження...</div>
      </div>
    );
  }

  if (dorms.length === 0) {
    return (
      <div className="min-h-screen bg-gray-950 p-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex gap-4 mb-6">
            <a href="/dashboard" className="btn-ghost">← Панель керування</a>
          </div>
          <div className="card text-center py-20 text-gray-500">
            Не знайдено жодного плану гуртожитку
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-7xl mx-auto space-y-6 animate-fade-in">
        <div className="mb-2">
          <a href="/dashboard" className="btn-ghost inline-flex items-center gap-2">← Панель керування</a>
        </div>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold gradient-text">
              {role === 'STUDENT' ? 'План гуртожитку' : 'Плани гуртожитків'}
            </h1>
            <p className="text-gray-400">Схема приміщень та розташування об'єктів</p>
          </div>
          <div className="flex gap-4">
            {dorms.length > 1 && (
              <select 
                className="input py-2" 
                value={activeDormId} 
                onChange={e => setActiveDormId(e.target.value)}
              >
                {dorms.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        {activeDorm && (
          <div className="space-y-6">
            <div className="card p-6 border-emerald-500/20 bg-emerald-500/5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-white mb-1">{activeDorm.name}</h2>
                  <p className="text-gray-400">{activeDorm.address} • Тип: {activeDorm.type || 'не вказано'}</p>
                </div>
                <div className="flex flex-wrap gap-3">
                  {activeDorm.planDocumentUrl && (
                    <a 
                      href={activeDorm.planDocumentUrl} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="btn-primary"
                      download
                    >
                      ⬇️ Завантажити файл плану
                    </a>
                  )}
                  {activeDorm.hasShelter && (
                    activeDorm.shelterMapUrl ? (
                      <a 
                        href={activeDorm.shelterMapUrl} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="bg-indigo-600/20 border border-indigo-500/40 hover:bg-indigo-500/35 hover:scale-[1.02] transition-all px-4 py-2 rounded-xl text-indigo-400 text-sm font-bold flex items-center gap-2 cursor-pointer shadow-lg shadow-indigo-500/10"
                        title="Відкрити сховище на Google Maps"
                      >
                        🛡️ Укриття: {activeDorm.shelterLocation || 'Показати на карті'} 📍
                      </a>
                    ) : (
                      <div className="bg-indigo-600/20 border border-indigo-500/40 px-4 py-2 rounded-xl text-indigo-400 text-sm font-bold flex items-center gap-2">
                        🛡️ Укриття: {activeDorm.shelterLocation || 'В будівлі'}
                      </div>
                    )
                  )}
                  {activeDorm.hasFirstAidStation && (
                    <div className="bg-red-600/20 border border-red-500/40 px-4 py-2 rounded-xl text-red-400 text-sm font-bold flex items-center gap-2">
                      🏥 Медпункт: {activeDorm.firstAidStationLocation || 'В будівлі'}
                    </div>
                  )}
                </div>
                {!activeDorm.planDocumentUrl && isAdmin && (
                  <div className="text-xs text-yellow-500">Файл плану не завантажено</div>
                )}
              </div>
            </div>

            {/* Plan Photos Gallery */}
            {activeDorm.planPhotos && activeDorm.planPhotos.length > 0 && (
              <div className="card p-6 space-y-4">
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <span>🖼️</span> Фотографії плану
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {activeDorm.planPhotos.map((url, idx) => (
                    <a 
                      key={idx} 
                      href={url} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="aspect-video rounded-xl overflow-hidden border border-gray-800 bg-gray-900 group relative"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt={`Plan photo ${idx + 1}`} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <span className="text-white text-sm font-medium">🔍 Переглянути</span>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-6">
              {activeDorm.floors.map(floor => (
                <div key={floor.id} className="card p-6">
                  <div className="flex items-center justify-between border-b border-gray-800 pb-4 mb-4">
                    <h3 className="text-xl font-bold text-emerald-400">Поверх {floor.number}</h3>
                    {floor.description && <span className="text-gray-400 text-sm">{floor.description}</span>}
                  </div>
                  
                  {/* Amenities Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    <div className="bg-gray-900/50 rounded-xl p-4 border border-gray-800 text-center">
                      <div className="text-2xl font-bold text-white mb-1">{floor.restroomsCount}</div>
                      <div className="text-xs text-gray-500 uppercase">Санвузли</div>
                    </div>
                    <div className="bg-gray-900/50 rounded-xl p-4 border border-gray-800 text-center">
                      <div className="text-2xl font-bold text-white mb-1">{floor.showersCount}</div>
                      <div className="text-xs text-gray-500 uppercase">Душові</div>
                    </div>
                    <div className="bg-gray-900/50 rounded-xl p-4 border border-gray-800 text-center">
                      <div className="text-2xl font-bold text-white mb-1">{floor.kitchensCount}</div>
                      <div className="text-xs text-gray-500 uppercase">Кухні</div>
                    </div>
                    <div className="bg-gray-900/50 rounded-xl p-4 border border-gray-800 text-center">
                      <div className="text-2xl font-bold text-white mb-1">{floor.staffRoomsCount}</div>
                      <div className="text-xs text-gray-500 uppercase">Службові кімнати</div>
                    </div>
                  </div>

                  {floor.fireExtinguisherLocation && (
                    <div className="mb-4 p-4 rounded-xl bg-orange-600/10 border border-orange-500/30 text-sm text-orange-300 flex items-center gap-3">
                      <span className="text-xl">🧯</span>
                      <div>
                        <strong className="text-orange-400 block text-xs uppercase tracking-widest mb-1">Вогнегасник</strong>
                        {floor.fireExtinguisherLocation}
                      </div>
                    </div>
                  )}

                  {floor.otherRoomsInfo && (
                    <div className="mb-6 p-4 rounded-xl bg-gray-800/30 text-sm text-gray-300">
                      <strong className="text-gray-400">Інші приміщення:</strong> {floor.otherRoomsInfo}
                    </div>
                  )}

                  {/* Rooms List */}
                  <div>
                    <h4 className="font-medium text-gray-400 mb-3 text-sm uppercase tracking-wider">Житлові кімнати на поверсі</h4>
                    {floor.rooms.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {floor.rooms.map(room => (
                          <div 
                            key={room.id} 
                            className="px-3 py-2 rounded-lg border border-gray-700 bg-gray-900/50 text-sm font-medium flex items-center gap-2"
                            title={`Місткість: ${room.capacity} | Статус: ${room.status}`}
                          >
                            <span>🚪 {room.number}</span>
                            {room.isFurnished && <span className="w-2 h-2 rounded-full bg-emerald-500" title="Мебльована"></span>}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-sm text-gray-600">Кімнати ще не додані на цей поверх</div>
                    )}
                  </div>

                </div>
              ))}
              {activeDorm.floors.length === 0 && (
                <div className="text-center py-10 text-gray-500">
                  Поверхи ще не налаштовані для цього гуртожитку
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
