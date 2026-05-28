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

        {/* Dormitory Rules Section */}
        <div className="card p-6 md:p-8 space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-100 flex items-center gap-2">
              <span>📜</span> Правила проживання у гуртожитку
            </h2>
            <p className="text-sm text-gray-400 mt-1">
              Кожен мешканець зобов'язаний дотримуватися нижченаведених правил. Порушення може призвести до дисциплінарних стягнень, аж до виселення.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Quiet Hours */}
            <div className="p-4 bg-gray-900/50 rounded-xl border border-gray-800">
              <h3 className="font-bold text-gray-200 flex items-center gap-2 mb-2">🌙 Режим тиші</h3>
              <ul className="text-sm text-gray-400 space-y-1 list-disc list-inside">
                <li>З 22:00 до 07:00 у будні дні (Пн–Пт)</li>
                <li>З 23:00 до 09:00 у вихідні та святкові дні</li>
                <li>Заборонено використання гучних електроприладів (пилосос, стіральна машина) під час тиші</li>
                <li>Музичні інструменти та гучний звук — тільки до 21:00</li>
              </ul>
            </div>

            {/* Guests Policy */}
            <div className="p-4 bg-gray-900/50 rounded-xl border border-gray-800">
              <h3 className="font-bold text-gray-200 flex items-center gap-2 mb-2">👥 Гостьовий режим</h3>
              <ul className="text-sm text-gray-400 space-y-1 list-disc list-inside">
                <li>Гості допускаються з 08:00 до 22:00</li>
                <li>Мешканець несе повну відповідальність за свого гостя</li>
                <li>Гість зобов'язаний пред'явити документ на прохідній</li>
                <li>Ночівля гостей заборонена без письмового дозволу коменданта</li>
                <li>Максимум 2 гості одночасно на кімнату</li>
              </ul>
            </div>

            {/* Hygiene */}
            <div className="p-4 bg-gray-900/50 rounded-xl border border-gray-800">
              <h3 className="font-bold text-gray-200 flex items-center gap-2 mb-2">🧹 Санітарні норми та чистота</h3>
              <ul className="text-sm text-gray-400 space-y-1 list-disc list-inside">
                <li>Щотижневе прибирання кімнати — обов'язкове</li>
                <li>Чергування на поверсі за графіком (кухня, коридор, санвузол)</li>
                <li>Вологе прибирання місць загального користування</li>
                <li>Харчові відходи виносити щоденно</li>
                <li>Заборонено зберігати швидкопсувні продукти поза холодильником</li>
              </ul>
            </div>

            {/* Fire Safety */}
            <div className="p-4 bg-red-900/10 rounded-xl border border-red-500/20">
              <h3 className="font-bold text-red-300 flex items-center gap-2 mb-2">🔥 Пожежна безпека</h3>
              <ul className="text-sm text-gray-400 space-y-1 list-disc list-inside">
                <li>Категорично заборонено використовувати обігрівачі, кип'ятильники та мультиварки без дозволу</li>
                <li>Заборонено блокувати евакуаційні виходи та загромаджувати коридори</li>
                <li>Кожен мешканець має знати план евакуації свого поверху</li>
                <li>Не залишайте електроприлади ввімкненими без нагляду</li>
                <li>Про несправності електромережі негайно повідомляти адміністрацію</li>
              </ul>
            </div>

            {/* Prohibited Activities */}
            <div className="p-4 bg-red-900/10 rounded-xl border border-red-500/20">
              <h3 className="font-bold text-red-300 flex items-center gap-2 mb-2">🚫 Категорично заборонено</h3>
              <ul className="text-sm text-gray-400 space-y-1 list-disc list-inside">
                <li>Вживання алкогольних напоїв та наркотичних речовин</li>
                <li>Куріння на території гуртожитку (включаючи електронні сигарети)</li>
                <li>Зберігання зброї, вибухових та легкозаймистих речовин</li>
                <li>Утримання домашніх тварин</li>
                <li>Азартні ігри на гроші</li>
                <li>Самовільне переселення та обмін кімнатами</li>
              </ul>
            </div>

            {/* Property Rules */}
            <div className="p-4 bg-gray-900/50 rounded-xl border border-gray-800">
              <h3 className="font-bold text-gray-200 flex items-center gap-2 mb-2">🏠 Майно та обладнання</h3>
              <ul className="text-sm text-gray-400 space-y-1 list-disc list-inside">
                <li>Мешканець несе матеріальну відповідальність за інвентар кімнати</li>
                <li>Заборонено переміщення меблів між кімнатами без дозволу</li>
                <li>Пошкоджене обладнання компенсується за рахунок мешканця</li>
                <li>Забороняється свердлити стіни, клеїти шпалери та змінювати інтер'єр</li>
                <li>При виселенні кімната повертається у початковому стані</li>
              </ul>
            </div>

            {/* Check-in/out */}
            <div className="p-4 bg-gray-900/50 rounded-xl border border-gray-800">
              <h3 className="font-bold text-gray-200 flex items-center gap-2 mb-2">🔑 Заселення та виселення</h3>
              <ul className="text-sm text-gray-400 space-y-1 list-disc list-inside">
                <li>Заселення здійснюється за ордером та актом приймання-передачі</li>
                <li>Виселення — після підписання обхідного листа</li>
                <li>При втраті ключів — негайно повідомити адміністрацію</li>
                <li>Повторне виготовлення ключів — за рахунок мешканця</li>
                <li>Вихід із гуртожитку після 23:00 — лише з повідомленням вахтеру</li>
              </ul>
            </div>

            {/* Community Living */}
            <div className="p-4 bg-indigo-900/10 rounded-xl border border-indigo-500/20">
              <h3 className="font-bold text-indigo-300 flex items-center gap-2 mb-2">🤝 Співжиття та взаємоповага</h3>
              <ul className="text-sm text-gray-400 space-y-1 list-disc list-inside">
                <li>Поважайте приватний простір та особисті речі сусідів</li>
                <li>Конфлікти вирішуються через адміністрацію або студентську раду</li>
                <li>Заборонена будь-яка форма дискримінації та булінгу</li>
                <li>Дотримуйтеся черги у місцях загального користування</li>
                <li>Беріть активну участь у житті гуртожитку!</li>
              </ul>
            </div>
          </div>

          <div className="mt-4 p-4 bg-amber-900/10 border border-amber-500/20 rounded-xl">
            <p className="text-sm text-amber-300">
              <span className="font-bold">⚠️ Увага:</span> За систематичне порушення правил проживання адміністрація залишає за собою право ініціювати процедуру виселення із гуртожитку відповідно до чинного законодавства та внутрішніх нормативних документів університету.
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}
