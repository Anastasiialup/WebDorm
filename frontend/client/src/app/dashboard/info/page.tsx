'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import toast from 'react-hot-toast';

export default function InfoPage() {
  const [preferences, setPreferences] = useState({
    notifyViaTelegram: false,
    notifyViaEmail: false,
    isTelegramLinked: false,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPreferences();
  }, []);

  async function loadPreferences() {
    try {
      const res = await apiFetch<any>('api/notifications/preferences');
      setPreferences({
        notifyViaTelegram: res.notifyViaTelegram || false,
        notifyViaEmail: res.notifyViaEmail || false,
        isTelegramLinked: res.isTelegramLinked || false,
      });
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function togglePreference(field: 'notifyViaTelegram' | 'notifyViaEmail') {
    const newValue = !preferences[field];
    try {
      await apiFetch('api/notifications/preferences', {
        method: 'PATCH',
        body: { [field]: newValue },
      });
      setPreferences({ ...preferences, [field]: newValue });
      toast.success('Налаштування збережено');
    } catch (e) {
      toast.error('Помилка збереження');
    }
  }

  async function handleLinkTelegram() {
    try {
      const res = await apiFetch<{ token: string | null }>('api/notifications/telegram/token');
      if (res.token) {
        window.open(`https://t.me/webdormbot?start=${res.token}`, '_blank');
      } else {
        toast.error('Telegram вже підключено.');
      }
    } catch (e) {
      toast.error('Помилка отримання токену');
    }
  }

  if (loading) return <div className="p-8 text-white">Завантаження...</div>;

  return (
    <div className="min-h-screen bg-gray-950 p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">
        
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold gradient-text">Інформація та Підтримка</h1>
            <p className="text-gray-400">Налаштування розсилок та контакти адміністрації</p>
          </div>
          <a href="/dashboard" className="btn-ghost">
            ← Назад
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Notification Preferences */}
          <div className="card p-6 space-y-6">
            <div>
              <h2 className="text-xl font-bold text-gray-100 flex items-center gap-2">
                <span>🔔</span> Налаштування сповіщень
              </h2>
              <p className="text-sm text-gray-400 mt-1">
                Отримуйте важливі новини вашого гуртожитку та системи загалом.
              </p>
            </div>

            <div className="space-y-4">
              <label className="flex items-center gap-3 cursor-pointer p-4 bg-gray-900/50 rounded-xl border border-gray-800 hover:border-indigo-500/50 transition-colors">
                <input 
                  type="checkbox" 
                  className="w-5 h-5 rounded border-gray-700 text-indigo-600 focus:ring-indigo-500 bg-gray-800"
                  checked={preferences.notifyViaEmail || false}
                  onChange={() => togglePreference('notifyViaEmail')}
                />
                <div>
                  <div className="font-bold text-gray-200">Розсилка на Email</div>
                  <div className="text-xs text-gray-500">Ми відправлятимемо новини на вашу електронну скриньку.</div>
                </div>
              </label>

              <label className="flex items-center gap-3 cursor-pointer p-4 bg-gray-900/50 rounded-xl border border-gray-800 hover:border-blue-500/50 transition-colors">
                <input 
                  type="checkbox" 
                  className="w-5 h-5 rounded border-gray-700 text-blue-600 focus:ring-blue-500 bg-gray-800"
                  checked={preferences.notifyViaTelegram || false}
                  onChange={() => togglePreference('notifyViaTelegram')}
                />
                <div className="flex-1">
                  <div className="font-bold text-gray-200">Сповіщення в Telegram</div>
                  <div className="text-xs text-gray-500">Швидкі пуш-повідомлення в офіційному боті.</div>
                </div>
              </label>

              {preferences.notifyViaTelegram && !preferences.isTelegramLinked && (
                <div className="p-4 bg-blue-900/20 border border-blue-500/30 rounded-xl animate-slide-up">
                  <p className="text-sm text-blue-200 mb-3">
                    Щоб отримувати повідомлення, вам необхідно підключити свого Telegram-бота до акаунту:
                  </p>
                  <button onClick={handleLinkTelegram} className="w-full btn-primary bg-blue-600 border-blue-500 hover:bg-blue-500 flex justify-center gap-2">
                    <span>✈️</span> Перейти в Telegram-бота
                  </button>
                </div>
              )}

              {preferences.isTelegramLinked && (
                <div className="p-3 bg-green-900/20 border border-green-500/30 rounded-xl flex items-center gap-2">
                  <span>✅</span>
                  <span className="text-sm text-green-300">Ваш Telegram успішно підключено!</span>
                </div>
              )}
            </div>
          </div>

          {/* Contact Info */}
          <div className="card p-6 space-y-6">
            <div>
              <h2 className="text-xl font-bold text-gray-100 flex items-center gap-2">
                <span>📞</span> Контакти та Допомога
              </h2>
              <p className="text-sm text-gray-400 mt-1">
                Куди звертатися у разі проблем чи запитань.
              </p>
            </div>

            <div className="space-y-4">
              <div className="p-4 bg-gray-900/50 rounded-xl border border-gray-800">
                <div className="text-xs font-bold uppercase text-gray-500 mb-1">Секретар у справах гуртожитку</div>
                <div className="text-gray-200">Іванова Марія Іванівна</div>
                <a href="tel:+380441234567" className="text-indigo-400 text-sm hover:underline">+38 (044) 123-45-67</a>
                <div className="text-xs text-gray-500 mt-1">Кабінет 101, 09:00 - 17:00</div>
              </div>

              <div className="p-4 bg-gray-900/50 rounded-xl border border-gray-800">
                <div className="text-xs font-bold uppercase text-gray-500 mb-1">Технічна підтримка системи</div>
                <div className="text-gray-200">Служба IT WebDorm</div>
                <a href="mailto:support@webdorm.ztu.edu.ua" className="text-indigo-400 text-sm hover:underline">support@webdorm.ztu.edu.ua</a>
                <div className="text-xs text-gray-500 mt-1">Відповідаємо протягом 24 годин.</div>
              </div>

              <div className="p-4 bg-red-900/10 border border-red-500/20 rounded-xl">
                <div className="text-xs font-bold uppercase text-red-500 mb-1">Екстрені служби</div>
                <div className="grid grid-cols-3 gap-2 mt-2">
                  <div className="text-center p-2 bg-gray-950 rounded border border-gray-800">
                    <div className="font-bold text-red-400">101</div>
                    <div className="text-[10px] text-gray-500">Пожежна</div>
                  </div>
                  <div className="text-center p-2 bg-gray-950 rounded border border-gray-800">
                    <div className="font-bold text-blue-400">102</div>
                    <div className="text-[10px] text-gray-500">Поліція</div>
                  </div>
                  <div className="text-center p-2 bg-gray-950 rounded border border-gray-800">
                    <div className="font-bold text-green-400">103</div>
                    <div className="text-[10px] text-gray-500">Швидка</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
