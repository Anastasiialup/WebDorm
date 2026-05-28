'use client';
// Digital Pass Screen with QR code generation

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import { QRCodeSVG } from 'qrcode.react';
import toast from 'react-hot-toast';

interface UserData {
  id: string;
  firstName: string;
  lastName: string;
  patronymic: string;
  avatarUrl?: string;
  resident?: {
    room: {
      number: string;
      floor: {
        number: number;
        dormitory: {
          name: string;
        };
      };
    };
  };
}

export default function StudentPassPage() {
  const [user, setUser] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const data = await apiFetch<UserData>('api/upload/me');
        setUser(data);
      } catch (err) {
        toast.error('Помилка завантаження даних');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <div className="p-10 text-center text-gray-500">Завантаження...</div>;

  if (!user?.resident?.room) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center p-6">
        <div className="card p-10 max-w-md text-center space-y-4">
          <div className="text-5xl">🚫</div>
          <h1 className="text-xl font-bold text-gray-100">Перепустка недоступна</h1>
          <p className="text-gray-400 text-sm">
            Вашу заяву на поселення ще не схвалено або ви не закріплені за жодною кімнатою.
          </p>
          <a href="/dashboard" className="btn-secondary w-full">Повернутись назад</a>
        </div>
      </div>
    );
  }

  const qrData = JSON.stringify({
    id: user.id,
    name: `${user.firstName} ${user.lastName}`,
    room: user.resident.room.number,
    dorm: user.resident.room.floor.dormitory.name,
    timestamp: new Date().toISOString(),
  });

  return (
    <div className="min-h-screen bg-gray-950 p-6 flex flex-col items-center justify-center">
      <div className="max-w-md w-full animate-fade-in space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold gradient-text">Електронна перепустка</h1>
          <a href="/dashboard" className="btn-ghost">← Назад</a>
        </div>

        <div className="card overflow-hidden shadow-2xl">
          {/* Card Header/Background */}
          <div className="h-24 bg-gradient-to-br from-indigo-600 to-purple-700 flex items-center justify-center">
            <h2 className="text-xl font-black text-white tracking-widest uppercase italic">WebDorm Pass</h2>
          </div>
          
          <div className="p-8 -mt-12 flex flex-col items-center">
            {/* Avatar */}
            <div className="w-24 h-24 rounded-2xl border-4 border-gray-950 bg-gray-900 overflow-hidden shadow-xl mb-4">
              <img 
                src={user.avatarUrl || `https://ui-avatars.com/api/?name=${user.firstName}+${user.lastName}&background=4f46e5&color=fff`} 
                alt="Profile" 
                className="w-full h-full object-cover"
              />
            </div>

            <div className="text-center mb-8">
              <h3 className="text-xl font-bold text-gray-100">{user.firstName} {user.lastName}</h3>
              <p className="text-sm text-gray-500">{user.patronymic}</p>
              <div className="mt-3 inline-block bg-indigo-500/10 border border-indigo-500/30 rounded-lg px-4 py-1.5">
                <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
                  {user.resident.room.floor.dormitory.name} • Кімн. {user.resident.room.number}
                </span>
              </div>
            </div>

            {/* QR Code */}
            <div className="bg-white p-4 rounded-3xl shadow-inner mb-6 ring-8 ring-gray-900/50">
              <QRCodeSVG 
                value={qrData} 
                size={200}
                level="H"
                includeMargin={false}
                imageSettings={{
                  src: "/favicon.png",
                  x: undefined,
                  y: undefined,
                  height: 40,
                  width: 40,
                  excavate: true,
                }}
              />
            </div>

            <p className="text-[10px] text-gray-600 text-center uppercase tracking-widest font-bold">
              Пред'явіть цей код на посту охорони
            </p>
          </div>
          
          <div className="bg-gray-900/50 p-4 border-t border-gray-800 text-center">
             <div className="text-[10px] text-gray-500">ID: {user.id.toUpperCase()}</div>
          </div>
        </div>
        
        <div className="text-center">
           <button 
             onClick={() => window.print()} 
             className="text-gray-500 hover:text-indigo-400 text-xs font-medium transition-colors"
           >
             🖨️ Роздрукувати перепустку
           </button>
        </div>
      </div>
    </div>
  );
}
