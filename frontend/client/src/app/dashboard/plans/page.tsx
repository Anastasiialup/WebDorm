'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import toast from 'react-hot-toast';
import { useSession } from 'next-auth/react';

interface Room {
  id: string;
  number: string;
  capacity: number;
  currentOccupancy?: number;
  status: string;
  isFurnished: boolean;
  area?: number | null;
  monthlyRate?: number | null;
  blockId?: string | null;
  residents?: any[];
}

interface Block {
  id: string;
  number: number;
  rooms: Room[];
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
  blocks?: Block[];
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

function getRoomStatus(room: Room): 'available' | 'occupied' | 'full' | 'maintenance' {
  if (room.status === 'MAINTENANCE') return 'maintenance';
  const occ = room.currentOccupancy ?? room.residents?.length ?? 0;
  if (occ === 0) return 'available';
  if (occ >= room.capacity) return 'full';
  return 'occupied';
}

const statusConfig = {
  available: {
    border: 'border-emerald-500/40',
    bg: 'bg-emerald-500/10',
    hoverBg: 'hover:bg-emerald-500/20',
    text: 'text-emerald-400',
    dot: 'bg-emerald-400',
    label: 'Вільна',
    shadow: 'hover:shadow-emerald-500/20',
  },
  occupied: {
    border: 'border-blue-500/40',
    bg: 'bg-blue-500/10',
    hoverBg: 'hover:bg-blue-500/20',
    text: 'text-blue-400',
    dot: 'bg-blue-400',
    label: 'Зайнята',
    shadow: 'hover:shadow-blue-500/20',
  },
  full: {
    border: 'border-red-500/40',
    bg: 'bg-red-500/10',
    hoverBg: 'hover:bg-red-500/20',
    text: 'text-red-400',
    dot: 'bg-red-400',
    label: 'Повна',
    shadow: 'hover:shadow-red-500/20',
  },
  maintenance: {
    border: 'border-amber-500/40',
    bg: 'bg-amber-500/10',
    hoverBg: 'hover:bg-amber-500/20',
    text: 'text-amber-400',
    dot: 'bg-amber-400',
    label: 'Обслуговування',
    shadow: 'hover:shadow-amber-500/20',
  },
};

function RoomCard({ room }: { room: Room }) {
  const status = getRoomStatus(room);
  const cfg = statusConfig[status];
  const occ = room.currentOccupancy ?? room.residents?.length ?? 0;

  return (
    <div className="relative group">
      <div
        className={`
          relative p-3 rounded-xl border ${cfg.border} ${cfg.bg} ${cfg.hoverBg}
          transition-all duration-300 cursor-default
          hover:scale-105 hover:shadow-lg ${cfg.shadow}
          backdrop-blur-sm
        `}
      >
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-sm font-bold text-white">{room.number}</span>
          <span className={`w-2 h-2 rounded-full ${cfg.dot} animate-pulse`} />
        </div>
        <div className="flex items-center justify-between">
          <span className={`text-xs font-medium ${cfg.text}`}>
            👤 {occ}/{room.capacity}
          </span>
          {room.isFurnished && (
            <span className="text-[10px] text-gray-500" title="Мебльована">🪑</span>
          )}
        </div>
      </div>

      {/* Tooltip */}
      <div className="
        absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2
        pointer-events-none opacity-0 group-hover:opacity-100
        transition-all duration-200 group-hover:translate-y-0 translate-y-1
      ">
        <div className="bg-gray-900 border border-gray-700 rounded-xl p-3 shadow-2xl min-w-[160px] text-xs space-y-1.5">
          <div className="font-bold text-white text-sm mb-2">Кімната {room.number}</div>
          <div className="flex justify-between">
            <span className="text-gray-400">Статус:</span>
            <span className={cfg.text}>{cfg.label}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">Заселення:</span>
            <span className="text-white">{occ} / {room.capacity}</span>
          </div>
          {room.area != null && (
            <div className="flex justify-between">
              <span className="text-gray-400">Площа:</span>
              <span className="text-white">{room.area} м²</span>
            </div>
          )}
          {room.monthlyRate != null && (
            <div className="flex justify-between">
              <span className="text-gray-400">Оплата/міс:</span>
              <span className="text-white">{room.monthlyRate} ₴</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-gray-400">Мебльована:</span>
            <span className="text-white">{room.isFurnished ? 'Так ✅' : 'Ні'}</span>
          </div>
          <div className="absolute left-1/2 -translate-x-1/2 top-full w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-gray-700" />
        </div>
      </div>
    </div>
  );
}

function FloorOccupancyBar({ rooms }: { rooms: Room[] }) {
  if (rooms.length === 0) return null;
  const totalCapacity = rooms.reduce((s, r) => s + r.capacity, 0);
  const totalOccupancy = rooms.reduce((s, r) => s + (r.currentOccupancy ?? r.residents?.length ?? 0), 0);
  const pct = totalCapacity > 0 ? Math.round((totalOccupancy / totalCapacity) * 100) : 0;

  let barColor = 'from-emerald-500 to-emerald-400';
  if (pct > 90) barColor = 'from-red-500 to-red-400';
  else if (pct > 70) barColor = 'from-amber-500 to-amber-400';
  else if (pct > 40) barColor = 'from-blue-500 to-blue-400';

  return (
    <div className="flex items-center gap-3 w-full max-w-xs">
      <div className="flex-1 h-2 bg-gray-800 rounded-full overflow-hidden">
        <div
          className={`h-full bg-gradient-to-r ${barColor} rounded-full transition-all duration-700 ease-out`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs text-gray-400 font-medium tabular-nums whitespace-nowrap">
        {totalOccupancy}/{totalCapacity} ({pct}%)
      </span>
    </div>
  );
}

function BlockCard({ block }: { block: Block }) {
  return (
    <div className="rounded-2xl border border-purple-500/20 bg-white/[0.02] backdrop-blur-sm p-4 transition-all duration-300 hover:border-purple-500/40 hover:bg-white/[0.04]">
      <div className="flex items-center gap-2 mb-3 pb-2 border-b border-gray-800/50">
        <span className="text-base font-bold text-purple-300">🧱 Блок {block.number}</span>
        <span className="text-sm" title="Спільний санвузол">🛁</span>
        <span className="text-[10px] text-gray-500 ml-auto bg-gray-800 px-2 py-0.5 rounded-full">
          {block.rooms.length} кімнат
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {block.rooms.map(room => (
          <RoomCard key={room.id} room={room} />
        ))}
      </div>
    </div>
  );
}

function AmenitiesBar({ floor }: { floor: Floor }) {
  const amenities = [
    { icon: '🚻', count: floor.restroomsCount, label: 'Санвузли' },
    { icon: '🚿', count: floor.showersCount, label: 'Душові' },
    { icon: '🍳', count: floor.kitchensCount, label: 'Кухні' },
    { icon: '🏢', count: floor.staffRoomsCount, label: 'Службові' },
  ].filter(a => a.count > 0);

  if (amenities.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {amenities.map(a => (
        <div
          key={a.label}
          className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-800/50 border border-gray-700/50 text-xs"
          title={a.label}
        >
          <span>{a.icon}</span>
          <span className="text-gray-300 font-medium">{a.count}</span>
        </div>
      ))}
    </div>
  );
}

function StatusLegend() {
  return (
    <div className="flex flex-wrap gap-3">
      {(Object.entries(statusConfig) as [string, typeof statusConfig.available][]).map(([key, cfg]) => (
        <div key={key} className="flex items-center gap-1.5 text-xs">
          <span className={`w-2.5 h-2.5 rounded-full ${cfg.dot}`} />
          <span className="text-gray-400">{cfg.label}</span>
        </div>
      ))}
    </div>
  );
}

function FloorSection({ floor, isBlockType }: { floor: Floor; isBlockType: boolean }) {
  // Get all rooms for this floor (from blocks or flat list)
  const allRooms: Room[] = isBlockType && floor.blocks && floor.blocks.length > 0
    ? floor.blocks.flatMap(b => b.rooms)
    : floor.rooms;

  // Rooms that are NOT assigned to any block (for corridor/other types, or unassigned rooms)
  const unblockedRooms = floor.rooms.filter(r => !r.blockId);

  return (
    <div className="rounded-2xl border border-gray-800/80 bg-white/[0.02] backdrop-blur-sm overflow-hidden transition-all duration-300 hover:border-gray-700/80">
      {/* Floor Header */}
      <div className="p-5 bg-gradient-to-r from-gray-900/80 to-transparent border-b border-gray-800/50">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-lg shadow-lg shadow-indigo-500/20">
              {floor.number}
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Поверх {floor.number}</h3>
              {floor.description && (
                <p className="text-xs text-gray-500">{floor.description}</p>
              )}
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            <FloorOccupancyBar rooms={allRooms} />
            <AmenitiesBar floor={floor} />
          </div>
        </div>
      </div>

      {/* Fire Extinguisher */}
      {floor.fireExtinguisherLocation && (
        <div className="mx-5 mt-4 p-3 rounded-xl bg-orange-600/10 border border-orange-500/20 text-sm text-orange-300 flex items-center gap-2.5">
          <span className="text-lg">🧯</span>
          <div>
            <span className="text-orange-400 font-semibold text-[10px] uppercase tracking-widest">Вогнегасник: </span>
            <span className="text-xs">{floor.fireExtinguisherLocation}</span>
          </div>
        </div>
      )}

      {/* Other Rooms */}
      {floor.otherRoomsInfo && (
        <div className="mx-5 mt-3 p-3 rounded-xl bg-gray-800/20 border border-gray-700/30 text-xs text-gray-400">
          <span className="text-gray-500 font-semibold">Інші приміщення:</span> {floor.otherRoomsInfo}
        </div>
      )}

      {/* Room Content */}
      <div className="p-5">
        {isBlockType && floor.blocks && floor.blocks.length > 0 ? (
          /* Block-type layout */
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...floor.blocks]
                .sort((a, b) => a.number - b.number)
                .map(block => (
                  <BlockCard key={block.id} block={block} />
                ))}
            </div>
            {/* Show any unblocked rooms too */}
            {unblockedRooms.length > 0 && (
              <div className="mt-4">
                <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                  Кімнати без блоку
                </h4>
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2">
                  {unblockedRooms.map(room => (
                    <RoomCard key={room.id} room={room} />
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Corridor-type layout */
          <div>
            {floor.rooms.length > 0 ? (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5">
                {floor.rooms.map(room => (
                  <RoomCard key={room.id} room={room} />
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-600 text-sm">
                Кімнати ще не додані на цей поверх
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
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
  const isBlockType = activeDorm?.type === 'блочний';

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 p-8 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
          <div className="text-gray-500">Завантаження планів...</div>
        </div>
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
            <p className="text-gray-400">Схема приміщень та розташування об&#39;єктів</p>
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

            {/* Status Legend */}
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Схема поверхів</h3>
              <StatusLegend />
            </div>

            {/* Floors */}
            <div className="grid grid-cols-1 gap-6">
              {activeDorm.floors.map(floor => (
                <FloorSection key={floor.id} floor={floor} isBlockType={isBlockType} />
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
