'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import toast from 'react-hot-toast';

interface CommonRoom {
  id: string;
  name: string;
  description: string;
  capacity: number;
  openTime: string;
  closeTime: string;
  availableDays: string;
  photoUrl: string;
  isActive: boolean;
  dormitory?: { name: string };
}

interface Booking {
  id: string;
  startTime: string;
  endTime: string;
  purpose: string;
  status: string;
  commonRoom: CommonRoom;
}

export default function StudentBookingsPage() {
  const [rooms, setRooms] = useState<CommonRoom[]>([]);
  const [myBookings, setMyBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedRoom, setSelectedRoom] = useState<CommonRoom | null>(null);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [duration, setDuration] = useState('30'); // minutes
  const [purpose, setPurpose] = useState('');
  const [attendees, setAttendees] = useState(1);
  const [roomBookings, setRoomBookings] = useState<Booking[]>([]);

  function getGoogleCalendarUrl(b: Booking) {
    const s = new Date(b.startTime);
    const e = new Date(b.endTime);
    
    // Format to YYYYMMDDTHHmmSSZ
    const formatUTC = (d: Date) => d.toISOString().replace(/-|:|\.\d\d\d/g, "");
    
    const startStr = formatUTC(s);
    const endStr = formatUTC(e);
    
    const title = encodeURIComponent(`Бронювання: ${b.commonRoom.name} 🗓️`);
    const details = encodeURIComponent(
      `Приміщення: ${b.commonRoom.name}\n` +
      `Мета бронювання: ${b.purpose || 'Не вказано'}\n` +
      `Адреса: ${b.commonRoom.dormitory?.name || ''}\n` +
      `Згенеровано через систему WebDorm.`
    );
    const location = encodeURIComponent(`${b.commonRoom.dormitory?.name || 'Гуртожиток'}`);
    
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${startStr}/${endStr}&details=${details}&location=${location}`;
  }

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [roomsRes, bookingsRes] = await Promise.all([
        apiFetch<CommonRoom[]>('api/common-rooms'),
        apiFetch<Booking[]>('api/bookings')
      ]);
      setRooms(roomsRes.filter(r => r.isActive));
      setMyBookings(bookingsRes);
    } catch (e) {
      toast.error('Помилка завантаження даних');
    } finally {
      setLoading(false);
    }
  }

  async function handleBook(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRoom || !date || !time) return;

    const startDateTime = new Date(`${date}T${time}`);
    const endDateTime = new Date(startDateTime.getTime() + parseInt(duration) * 60000);

    // Basic validation for opening hours
    const [openH, openM] = selectedRoom.openTime.split(':').map(Number);
    const [closeH, closeM] = selectedRoom.closeTime.split(':').map(Number);
    const startH = startDateTime.getHours();
    const startM = startDateTime.getMinutes();
    const endH = endDateTime.getHours();
    const endM = endDateTime.getMinutes();

    const startTimeInMins = startH * 60 + startM;
    const endTimeInMins = endH * 60 + endM;
    const openTimeInMins = openH * 60 + openM;
    const closeTimeInMins = closeH * 60 + closeM;

    if (startTimeInMins < openTimeInMins || endTimeInMins > closeTimeInMins) {
      toast.error(`Час повинен бути в межах ${selectedRoom.openTime} - ${selectedRoom.closeTime}`);
      return;
    }

    // Validation for days
    const dayOfWeek = startDateTime.getDay().toString();
    const availableDays = selectedRoom.availableDays || '1,2,3,4,5,6,0';
    if (!availableDays.split(',').includes(dayOfWeek)) {
      toast.error('У цей день тижня приміщення зачинене');
      return;
    }

    // Client-side collision check
    const clashing = roomBookings.some(b => {
      const bStart = new Date(b.startTime);
      const bEnd = new Date(b.endTime);
      return bStart < endDateTime && bEnd > startDateTime;
    });
    if (clashing) {
      toast.error('Обраний проміжок часу перетинається з іншим бронюванням!');
      return;
    }

    try {
      await apiFetch('api/bookings', {
        method: 'POST',
        body: {
          commonRoomId: selectedRoom.id,
          startTime: startDateTime.toISOString(),
          endTime: endDateTime.toISOString(),
          purpose,
          attendees,
        }
      });
      toast.success('Бронювання успішно створено!');
      setSelectedRoom(null);
      loadData();
      if (date) fetchRoomBookings(selectedRoom.id);
    } catch (err: any) {
      toast.error(err.message || 'Помилка бронювання');
    }
  }

  async function handleCancelBooking(id: string) {
    if (!confirm('Видалити це бронювання?')) return;
    try {
      await apiFetch(`api/bookings/${id}`, { method: 'DELETE' });
      toast.success('Бронювання видалено');
      loadData();
    } catch (err: any) {
      toast.error('Помилка видалення');
    }
  }

  async function fetchRoomBookings(roomId: string) {
    try {
      const res = await apiFetch<Booking[]>(`api/bookings/room/${roomId}`);
      setRoomBookings(res);
    } catch (e) {
      toast.error('Не вдалося завантажити розклад');
    }
  }

  function handleRoomSelect(room: CommonRoom) {
    setSelectedRoom(room);
    setDate(getTodayDate());
    setTime(room.openTime);
    fetchRoomBookings(room.id);
  }

  function getTodayDate() {
    const today = new Date();
    return today.toISOString().split('T')[0];
  }

  function generateTimeSlots() {
    if (!selectedRoom || !date) return [];
    
    const selectedDateObj = new Date(`${date}T00:00:00`);
    const dayOfWeek = selectedDateObj.getDay().toString();
    const availableDays = selectedRoom.availableDays || '1,2,3,4,5,6,0';
    if (!availableDays.split(',').includes(dayOfWeek)) {
      return []; // Closed
    }

    const slots = [];
    const [openH, openM] = selectedRoom.openTime.split(':').map(Number);
    const [closeH, closeM] = selectedRoom.closeTime.split(':').map(Number);
    
    let current = new Date(`${date}T00:00:00`);
    current.setHours(openH, openM, 0, 0);
    
    const end = new Date(`${date}T00:00:00`);
    end.setHours(closeH, closeM, 0, 0);

    const now = new Date();

    while (current < end) {
      const slotStart = new Date(current);
      const slotEnd = new Date(current.getTime() + 30 * 60000);
      if (slotEnd > end) break;
      
      const timeString = `${slotStart.getHours().toString().padStart(2, '0')}:${slotStart.getMinutes().toString().padStart(2, '0')}`;
      const isPast = slotStart < now;
      const isOccupied = roomBookings.some(b => {
        const bStart = new Date(b.startTime);
        const bEnd = new Date(b.endTime);
        return bStart < slotEnd && bEnd > slotStart;
      });

      slots.push({ time: timeString, isPast, isOccupied });
      current = new Date(current.getTime() + 30 * 60000);
    }
    return slots;
  }

  const timeSlots = generateTimeSlots();

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-6xl mx-auto space-y-8 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold gradient-text">Бронювання приміщень</h1>
            <p className="text-gray-400">Спортзали, пральні та інші спільні зони</p>
          </div>
          <a href="/dashboard" className="btn-ghost">← Назад</a>
        </div>

        {/* Rooms Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {loading ? (
            <div className="col-span-full text-center py-10 text-gray-500">Завантаження...</div>
          ) : rooms.map(room => (
            <div 
              key={room.id} 
              className={`card cursor-pointer transition-all duration-300 ${selectedRoom?.id === room.id ? 'ring-2 ring-indigo-500 transform scale-[1.02]' : 'hover:bg-gray-900/80'}`}
              onClick={() => handleRoomSelect(room)}
            >
              <div className="h-40 bg-gray-800 relative overflow-hidden rounded-t-xl">
                {room.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={room.photoUrl} alt={room.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-4xl">📸</div>
                )}
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4">
                  <h3 className="font-bold text-lg text-white">{room.name}</h3>
                </div>
              </div>
              <div className="p-4 text-sm text-gray-400 space-y-2">
                {room.dormitory && (
                  <div className="text-xs text-indigo-300 font-medium mb-1">
                    📍 {room.dormitory.name}
                  </div>
                )}
                <p className="line-clamp-2">{room.description || 'Немає опису'}</p>
                <div className="flex justify-between items-center pt-2">
                  <span className="flex items-center gap-1">👥 {room.capacity}</span>
                  <span className="flex items-center gap-1 text-indigo-400">🕒 {room.openTime}-{room.closeTime}</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Booking Form (Shows when a room is selected) */}
        {selectedRoom && (
          <div className="card p-6 bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border-indigo-500/30">
            <h2 className="text-xl font-bold mb-1 flex items-center gap-2">
              <span>📅</span> Забронювати {selectedRoom.name}
            </h2>
            {selectedRoom.dormitory && (
              <p className="text-sm text-indigo-300 mb-4 ml-8">📍 {selectedRoom.dormitory.name}</p>
            )}
            <form onSubmit={handleBook} className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
              <div className="space-y-4">
                <div>
                  <label className="label">Дата</label>
                  <input type="date" required min={getTodayDate()} className="input" value={date} onChange={e => setDate(e.target.value)} />
                </div>
                
                {/* Visual Timeline Grid */}
                {date && (
                  <div>
                    <label className="label mb-2">Доступні слоти (по 30 хв)</label>
                    {timeSlots.length === 0 ? (
                      <div className="text-sm text-red-400 p-3 bg-red-500/10 rounded-lg border border-red-500/20">
                        Приміщення зачинене у цей день
                      </div>
                    ) : (
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-48 overflow-y-auto p-2 bg-gray-900/50 rounded-lg border border-gray-800">
                        {timeSlots.map((slot, idx) => {
                          let isSelected = false;
                          let wouldBeClashing = false;
                          
                          if (time) {
                            const [startH, startM] = time.split(':').map(Number);
                            const selectedStartInMins = startH * 60 + startM;
                            const selectedEndInMins = selectedStartInMins + parseInt(duration);
                            
                            const [slotH, slotM] = slot.time.split(':').map(Number);
                            const slotStartInMins = slotH * 60 + slotM;
                            
                            isSelected = slotStartInMins >= selectedStartInMins && slotStartInMins < selectedEndInMins;
                            if (isSelected && (slot.isOccupied || slot.isPast)) {
                              wouldBeClashing = true;
                            }
                          }

                          let btnClass = "text-xs py-2 rounded-md font-medium transition-all text-center border ";
                          
                          if (wouldBeClashing) {
                            btnClass += "bg-red-600/30 text-red-400 border-red-500/50 animate-pulse cursor-not-allowed";
                          } else if (slot.isPast || slot.isOccupied) {
                            btnClass += "bg-gray-800/50 text-gray-500 border-transparent cursor-not-allowed";
                          } else if (isSelected) {
                            btnClass += "bg-indigo-500 text-white border-indigo-400 shadow-lg shadow-indigo-500/20 transform scale-105 font-bold";
                          } else {
                            btnClass += "bg-gray-800 text-gray-300 border-gray-700 hover:border-indigo-500 hover:text-white cursor-pointer";
                          }

                          return (
                            <div 
                              key={idx}
                              className={btnClass}
                              onClick={() => {
                                if (!slot.isPast && !slot.isOccupied) {
                                  setTime(slot.time);
                                }
                              }}
                              title={slot.isOccupied ? "Зайнято" : slot.isPast ? "Час минув" : isSelected ? "Обрано для бронювання" : "Вільно"}
                            >
                              {slot.time}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Обраний час</label>
                    <input type="time" required className="input bg-gray-800/50" value={time} onChange={e => setTime(e.target.value)} />
                  </div>
                  <div>
                    <label className="label">Тривалість</label>
                    <select className="input" value={duration} onChange={e => setDuration(e.target.value)}>
                      <option value="10">10 хвилин</option>
                      <option value="20">20 хвилин</option>
                      <option value="30">30 хвилин</option>
                      <option value="45">45 хвилин</option>
                      <option value="60">1 година</option>
                      <option value="90">1.5 години</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="label">Мета бронювання</label>
                  <input type="text" className="input" placeholder="Наприклад: Тренування, прання..." value={purpose} onChange={e => setPurpose(e.target.value)} />
                </div>
                <div className="flex items-end gap-4">
                  <div className="flex-1">
                    <label className="label">Кількість людей</label>
                    <input type="number" min="1" max={selectedRoom.capacity} required className="input" value={attendees} onChange={e => setAttendees(parseInt(e.target.value))} />
                  </div>
                  <button type="submit" className="btn-primary w-full h-[42px]">Підтвердити</button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* My Bookings */}
        {myBookings.length > 0 && (
          <div className="mt-12">
            <h2 className="text-2xl font-bold mb-6">Мої бронювання</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myBookings.map(b => {
                const s = new Date(b.startTime);
                const e = new Date(b.endTime);
                return (
                  <div key={b.id} className="card p-4 flex flex-col sm:flex-row gap-4 items-center">
                    <div className="h-20 w-20 rounded-lg bg-gray-800 overflow-hidden flex-shrink-0">
                      {b.commonRoom.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={b.commonRoom.photoUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xl">📸</div>
                      )}
                    </div>
                    <div className="flex-1">
                      <h4 className="font-bold text-lg text-white mb-1">{b.commonRoom.name}</h4>
                      {b.commonRoom.dormitory && (
                        <p className="text-xs text-indigo-300 mb-2">📍 {b.commonRoom.dormitory.name}</p>
                      )}
                      <p className="text-sm text-gray-400">
                        {s.toLocaleDateString('uk-UA')} • {s.getHours().toString().padStart(2, '0')}:{s.getMinutes().toString().padStart(2, '0')} - {e.getHours().toString().padStart(2, '0')}:{e.getMinutes().toString().padStart(2, '0')}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">{b.purpose}</p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span className={`badge ${b.status === 'APPROVED' ? 'badge-green' : b.status === 'REJECTED' ? 'badge-red' : 'badge-yellow'}`}>
                        {b.status === 'APPROVED' ? '✅ Підтверджено' : b.status === 'REJECTED' ? '❌ Відхилено' : '⏳ В очікуванні'}
                      </span>
                      {b.status === 'APPROVED' && (
                        <a 
                          href={getGoogleCalendarUrl(b)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-primary py-1 px-3 text-[11px] rounded-lg mt-1 font-bold flex items-center justify-center gap-1 cursor-pointer bg-gradient-to-r from-blue-600 to-indigo-600 border-none shadow-sm shadow-blue-500/20 hover:scale-[1.02] active:scale-[0.98] transition-all"
                        >
                          📅 Додати в Календар
                        </a>
                      )}
                      <button 
                        onClick={() => handleCancelBooking(b.id)}
                        className="text-xs text-red-400 hover:text-red-300 transition-colors mt-1"
                      >
                        Скасувати
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
