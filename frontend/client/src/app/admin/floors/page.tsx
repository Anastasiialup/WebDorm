'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import toast from 'react-hot-toast';

interface Dormitory {
  id: string;
  name: string;
  totalFloors: number;
}

interface Floor {
  id: string;
  number: number;
  staffRoomsCount: number;
  restroomsCount: number;
  showersCount: number;
  kitchensCount: number;
  otherRoomsInfo?: string | null;
  fireExtinguisherLocation?: string | null;
}

export default function AdminFloorsPage() {
  const [dormitories, setDormitories] = useState<Dormitory[]>([]);
  const [selectedDormId, setSelectedDormId] = useState('');
  const [floors, setFloors] = useState<Floor[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingFloors, setLoadingFloors] = useState(false);

  useEffect(() => {
    loadDormitories();
  }, []);

  useEffect(() => {
    if (selectedDormId) loadFloors(selectedDormId);
    else setFloors([]);
  }, [selectedDormId]);

  async function loadDormitories() {
    setLoading(true);
    try {
      const res = await apiFetch<Dormitory[]>('api/dormitories');
      setDormitories(res);
      if (res.length === 1) setSelectedDormId(res[0].id);
    } catch {
      toast.error('Помилка завантаження гуртожитків');
    } finally {
      setLoading(false);
    }
  }

  async function loadFloors(dormId: string) {
    setLoadingFloors(true);
    try {
      const dorm = await apiFetch<{ floors: Floor[] }>(`api/dormitories/${dormId}`);
      const sorted = [...(dorm.floors || [])].sort((a, b) => a.number - b.number);
      setFloors(sorted);
    } catch {
      toast.error('Помилка завантаження поверхів');
      setFloors([]);
    } finally {
      setLoadingFloors(false);
    }
  }

  async function handleFloorSave(floorId: string, floor: Floor) {
    try {
      await apiFetch(`api/dormitories/floors/${floorId}`, {
        method: 'PATCH',
        body: {
          staffRoomsCount: floor.staffRoomsCount,
          restroomsCount: floor.restroomsCount,
          showersCount: floor.showersCount,
          kitchensCount: floor.kitchensCount,
          otherRoomsInfo: floor.otherRoomsInfo,
          fireExtinguisherLocation: floor.fireExtinguisherLocation,
        },
      });
      toast.success(`Поверх ${floor.number} збережено`);
    } catch {
      toast.error('Помилка збереження');
    }
  }

  const selectedDorm = dormitories.find((d) => d.id === selectedDormId);

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold gradient-text">Поверхи гуртожитку</h1>
            <p className="text-gray-400">
              Редагування плану поверхів (службові приміщення, санвузли, кухні)
            </p>
          </div>
          <a href="/dashboard" className="btn-ghost">
            ← Панель керування
          </a>
        </div>

        <div className="card p-6 space-y-4">
          {loading ? (
            <p className="text-gray-500 text-center py-8">Завантаження...</p>
          ) : dormitories.length === 0 ? (
            <p className="text-gray-500 text-center py-8">
              Немає призначених гуртожитків. Зверніться до адміністратора.
            </p>
          ) : (
            <>
              <div>
                <label className="label">Гуртожиток</label>
                <select
                  className="input"
                  value={selectedDormId}
                  onChange={(e) => setSelectedDormId(e.target.value)}
                >
                  <option value="">Оберіть гуртожиток</option>
                  {dormitories.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.totalFloors} поверхів)
                    </option>
                  ))}
                </select>
              </div>

              {selectedDormId && (
                <>
                  <div className="flex items-center gap-2 text-sm text-gray-400">
                    <span className="badge badge-indigo">{selectedDorm?.name}</span>
                    <span>
                      Поверхів у системі: <strong className="text-white">{floors.length}</strong>
                    </span>
                  </div>

                  {loadingFloors ? (
                    <p className="text-gray-500 text-center py-8">Завантаження поверхів...</p>
                  ) : floors.length === 0 ? (
                    <p className="text-gray-500 text-center py-8">
                      Поверхи ще не налаштовані адміністратором.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {floors.map((floor) => (
                        <div
                          key={floor.id}
                          className="p-4 border border-gray-800 rounded-xl bg-gray-900/30"
                        >
                          <h3 className="font-bold text-lg mb-3">Поверх {floor.number}</h3>
                          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                            <div>
                              <label className="text-xs text-gray-500 block mb-1">
                                Службові кімнати
                              </label>
                              <input
                                type="number"
                                min="0"
                                className="input py-1 px-2 text-sm"
                                value={floor.staffRoomsCount}
                                onChange={(e) =>
                                  setFloors((prev) =>
                                    prev.map((f) =>
                                      f.id === floor.id
                                        ? {
                                            ...f,
                                            staffRoomsCount: parseInt(e.target.value) || 0,
                                          }
                                        : f,
                                    ),
                                  )
                                }
                              />
                            </div>
                            <div>
                              <label className="text-xs text-gray-500 block mb-1">Санвузли</label>
                              <input
                                type="number"
                                min="0"
                                className="input py-1 px-2 text-sm"
                                value={floor.restroomsCount}
                                onChange={(e) =>
                                  setFloors((prev) =>
                                    prev.map((f) =>
                                      f.id === floor.id
                                        ? {
                                            ...f,
                                            restroomsCount: parseInt(e.target.value) || 0,
                                          }
                                        : f,
                                    ),
                                  )
                                }
                              />
                            </div>
                            <div>
                              <label className="text-xs text-gray-500 block mb-1">Душові</label>
                              <input
                                type="number"
                                min="0"
                                className="input py-1 px-2 text-sm"
                                value={floor.showersCount}
                                onChange={(e) =>
                                  setFloors((prev) =>
                                    prev.map((f) =>
                                      f.id === floor.id
                                        ? {
                                            ...f,
                                            showersCount: parseInt(e.target.value) || 0,
                                          }
                                        : f,
                                    ),
                                  )
                                }
                              />
                            </div>
                            <div>
                              <label className="text-xs text-gray-500 block mb-1">Кухні</label>
                              <input
                                type="number"
                                min="0"
                                className="input py-1 px-2 text-sm"
                                value={floor.kitchensCount}
                                onChange={(e) =>
                                  setFloors((prev) =>
                                    prev.map((f) =>
                                      f.id === floor.id
                                        ? {
                                            ...f,
                                            kitchensCount: parseInt(e.target.value) || 0,
                                          }
                                        : f,
                                    ),
                                  )
                                }
                              />
                            </div>
                            <div className="flex items-end">
                              <button
                                onClick={() => handleFloorSave(floor.id, floor)}
                                className="btn-primary w-full py-1.5 text-sm"
                              >
                                Зберегти
                              </button>
                            </div>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
                            <div>
                              <label className="text-xs text-gray-500 block mb-1">
                                🧯 Вогнегасник
                              </label>
                              <input
                                type="text"
                                className="input py-1 px-2 text-sm"
                                value={floor.fireExtinguisherLocation || ''}
                                onChange={(e) =>
                                  setFloors((prev) =>
                                    prev.map((f) =>
                                      f.id === floor.id
                                        ? { ...f, fireExtinguisherLocation: e.target.value }
                                        : f,
                                    ),
                                  )
                                }
                                placeholder="Де на поверсі?"
                              />
                            </div>
                            <div>
                              <label className="text-xs text-gray-500 block mb-1">
                                Інші приміщення
                              </label>
                              <input
                                type="text"
                                className="input py-1 px-2 text-sm"
                                value={floor.otherRoomsInfo || ''}
                                onChange={(e) =>
                                  setFloors((prev) =>
                                    prev.map((f) =>
                                      f.id === floor.id
                                        ? { ...f, otherRoomsInfo: e.target.value }
                                        : f,
                                    ),
                                  )
                                }
                                placeholder="Комора, пральня..."
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
