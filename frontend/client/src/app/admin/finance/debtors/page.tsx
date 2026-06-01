'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import toast from 'react-hot-toast';

interface Debtor {
  residentId: string;
  studentId: string;
  faculty: string;
  year: number;
  user: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string | null;
  };
  room: {
    number: string;
    dormitory: string;
  } | null;
  missedCount: number;
  missedPayments: {
    description: string;
    amount: number;
    dueDate: string;
  }[];
}

interface TuitionDebtor {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  studentId: string;
  faculty: string;
  year: number;
  room: { number: string; dormitory: string } | null;
}

export default function AccountantDebtorsPage() {
  const [debtors, setDebtors] = useState<Debtor[]>([]);
  const [tuitionDebtors, setTuitionDebtors] = useState<TuitionDebtor[]>([]);
  const [loading, setLoading] = useState(true);

  // Import states
  const [importEmails, setImportEmails] = useState('');
  const [importing, setImporting] = useState(false);
  const [importResults, setImportResults] = useState<{ updatedCount: number; emails: string[] } | null>(null);

  useEffect(() => {
    loadDebtors();
  }, []);

  async function loadDebtors() {
    setLoading(true);
    try {
      const [res, tRes] = await Promise.all([
        apiFetch<Debtor[]>('api/finance/debtors'),
        apiFetch<TuitionDebtor[]>('api/finance/tuition-debtors')
      ]);
      setDebtors(res);
      setTuitionDebtors(tRes);
    } catch (e) {
      toast.error('Помилка завантаження списку боржників');
    } finally {
      setLoading(false);
    }
  }

  async function handleImport(customEmails?: string) {
    const rawEmails = customEmails || importEmails;
    if (!rawEmails.trim()) {
      toast.error('Будь ласка, введіть e-mail студентів');
      return;
    }

    const emailList = rawEmails
      .split(/[\n,;]+/)
      .map((e) => e.trim())
      .filter((e) => e.length > 0);

    if (emailList.length === 0) {
      toast.error('Не знайдено жодної e-mail адреси');
      return;
    }

    setImporting(true);
    try {
      const res = await apiFetch<{ success: boolean; updatedCount: number; emails: string[] }>(
        'api/finance/import',
        {
          method: 'POST',
          body: { emails: emailList },
        }
      );
      setImportResults({ updatedCount: res.updatedCount, emails: res.emails });
      toast.success(`Успішно імпортовано! Оповіщено студентів: ${res.updatedCount}`);
      setImportEmails('');
      loadDebtors();
    } catch (e) {
      toast.error('Помилка імпорту списку з університету');
    } finally {
      setImporting(false);
    }
  }

  async function handleClearTuitionDebt(userId: string) {
    if (!confirm('Скасувати заборгованість за навчання для цього студента?')) return;
    try {
      await apiFetch(`api/finance/clear-debt/${userId}`, { method: 'POST' });
      toast.success('Заборгованість скасовано');
      loadDebtors();
    } catch (e) {
      toast.error('Помилка скасування заборгованості');
    }
  }

  // Helper to trigger automated university simulation for testing
  function handleSimulateUniversity() {
    const debtorEmails = debtors.map((d) => d.user.email);
    const defaultEmails = debtorEmails.length > 0 
      ? debtorEmails.join(', ') 
      : 'student@ztu.edu.ua, anastasiya.lupashyna@ztu.edu.ua';

    setImportEmails(defaultEmails);
    toast.success('Скопійовано e-mail мешканців для симуляції боргу навчання!');
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      {/* Back Button */}
      <div className="mb-6">
        <a
          href="/dashboard"
          className="inline-flex items-center gap-2 text-indigo-400 hover:text-indigo-300 font-semibold transition-colors bg-gray-950/95 border border-gray-800 rounded-lg px-4 py-2 hover:bg-gray-900/90 shadow-md"
        >
          ← Повернутися до кабінету
        </a>
      </div>

      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-white mb-2">🚨 Боржники та інтеграція з Університетом</h1>
        <p className="text-gray-400">Облік пропусків оплати гуртожитку та імпорт заборгованостей з навчання з автоматичним сповіщенням</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Debtor List Panel */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-gray-950/95 border border-gray-800 rounded-2xl overflow-hidden shadow-2xl backdrop-blur-md">
            <div className="bg-gray-900 px-6 py-4 border-b border-gray-800 flex justify-between items-center">
              <h3 className="text-lg font-bold text-white">📉 Студенти із заборгованістю гуртожитку</h3>
              <span className="badge badge-red font-bold">{debtors.length} боржників</span>
            </div>

            {loading ? (
              <div className="py-20 text-center text-gray-400">Завантаження боржників...</div>
            ) : debtors.length === 0 ? (
              <div className="py-20 text-center text-gray-400 font-semibold">Боржників за житлові послуги не виявлено! Всі рахунки сплачено вчасно.</div>
            ) : (
              <div className="divide-y divide-gray-850 bg-gray-950/50">
                {debtors.map((d) => (
                  <div key={d.residentId} className="p-6 hover:bg-indigo-950/10 transition-colors space-y-4">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                      <div>
                        <h4 className="text-lg font-bold text-white">
                          {d.user.lastName} {d.user.firstName}
                        </h4>
                        <p className="text-sm text-gray-300 font-semibold">
                          {d.room ? `${d.room.dormitory}, к. ${d.room.number}` : 'Не заселений'} · {d.faculty}, {d.year} курс
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="badge badge-red font-bold text-xs">
                          {d.missedCount} {d.missedCount === 1 ? 'пропуск' : d.missedCount < 5 ? 'пропуски' : 'пропусків'} оплати
                        </span>
                      </div>
                    </div>

                    <div className="bg-gray-900/90 border border-gray-800 rounded-lg p-4 space-y-2">
                      <div className="text-xs font-bold text-gray-300 uppercase tracking-wider mb-2">Деталі недійсних рахунків:</div>
                      <ul className="space-y-1.5 text-sm text-gray-200 font-semibold">
                        {d.missedPayments.map((p, idx) => (
                          <li key={idx} className="flex justify-between items-center border-b border-gray-800/55 pb-1.5 last:border-0 last:pb-0">
                            <span>
                              📌 {p.description} (термін: {new Date(p.dueDate).toLocaleDateString('uk-UA')})
                            </span>
                            <span className="font-bold text-rose-400">{p.amount} ₴</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex flex-wrap gap-4 text-xs text-gray-300 font-semibold">
                      <div>📧 E-mail: <span className="text-white font-bold">{d.user.email}</span></div>
                      <div>📞 Телефон: <span className="text-white font-bold">{d.user.phone || 'не вказано'}</span></div>
                      <div>🆔 Студентський: <span className="text-white font-bold">{d.studentId}</span></div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-gray-950/95 border border-gray-800 rounded-2xl overflow-hidden shadow-2xl backdrop-blur-md mt-6">
            <div className="bg-gray-900 px-6 py-4 border-b border-gray-800 flex justify-between items-center">
              <h3 className="text-lg font-bold text-white">🎓 Студенти із заборгованістю за навчання</h3>
              <span className="badge badge-yellow font-bold">{tuitionDebtors.length} боржників</span>
            </div>

            {loading ? (
              <div className="py-20 text-center text-gray-400">Завантаження боржників...</div>
            ) : tuitionDebtors.length === 0 ? (
              <div className="py-20 text-center text-gray-400 font-semibold">Боржників за навчання не виявлено!</div>
            ) : (
              <div className="divide-y divide-gray-850 bg-gray-950/50">
                {tuitionDebtors.map((d) => (
                  <div key={d.userId} className="p-6 hover:bg-amber-950/10 transition-colors space-y-4">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                      <div>
                        <h4 className="text-lg font-bold text-white">
                          {d.lastName} {d.firstName}
                        </h4>
                        <p className="text-sm text-gray-300 font-semibold">
                          {d.room ? `${d.room.dormitory}, к. ${d.room.number}` : 'Не заселений'} · {d.faculty}, {d.year} курс
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleClearTuitionDebt(d.userId)}
                          className="px-4 py-2 rounded-lg text-xs font-bold shadow bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-500/30 transition-all duration-300"
                        >
                          ✅ Скасувати борг
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-4 text-xs text-gray-300 font-semibold">
                      <div>📧 E-mail: <span className="text-white font-bold">{d.email}</span></div>
                      <div>📞 Телефон: <span className="text-white font-bold">{d.phone || 'не вказано'}</span></div>
                      <div>🆔 Студентський: <span className="text-white font-bold">{d.studentId}</span></div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* University Debt Import Panel */}
        <div className="space-y-6">
          <div className="bg-gray-950/95 p-6 border border-indigo-500/30 bg-indigo-950/20 rounded-2xl shadow-2xl backdrop-blur-md">
            <h3 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
              🎓 Імпорт реєстру Університету
            </h3>
            <p className="text-sm text-gray-200 mb-4 leading-relaxed font-semibold">
              Введіть e-mail адреси студентів, які мають <b>заборгованість з оплати навчання в університеті</b>.
              <br />
              <br />
              Система миттєво відправить попередження про виселення через <b>Telegram-бот</b> та <b>Email</b>, а також відобразить попереджувальний банер в їхньому кабінеті.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-2">E-mail студентів (через кому чи з нового рядка)</label>
                <textarea
                  value={importEmails}
                  onChange={(e) => setImportEmails(e.target.value)}
                  placeholder="student@ztu.edu.ua, anastasiya.lupashyna@ztu.edu.ua"
                  rows={5}
                  className="w-full bg-gray-900 border border-gray-800 rounded-lg px-4 py-2.5 text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500 transition-colors resize-none text-sm font-mono font-semibold"
                />
              </div>

              <div className="flex flex-col gap-2">
                <button
                  onClick={() => handleImport()}
                  disabled={importing}
                  className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold py-2.5 rounded-lg shadow-lg hover:shadow-indigo-500/20 transition-all text-sm"
                >
                  {importing ? 'Надсилання повідомлень...' : '📢 Імпортувати та оповістити'}
                </button>

                <button
                  onClick={handleSimulateUniversity}
                  type="button"
                  className="w-full bg-gray-850 hover:bg-gray-800 text-gray-200 border border-gray-700 font-medium py-2 rounded-lg text-xs transition-colors"
                >
                  ⚡ Симулювати реєстр з Університету
                </button>
              </div>
            </div>

            {importResults && (
              <div className="mt-6 border-t border-gray-800 pt-4 space-y-2 animate-fadeIn">
                <div className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Результати імпорту:</div>
                <p className="text-sm text-gray-200 font-semibold">
                  Позначено студентів із боргом: <strong className="text-white">{importResults.updatedCount}</strong>
                </p>
                {importResults.emails.length > 0 && (
                  <div className="bg-gray-950/90 p-2.5 rounded border border-gray-800 text-xs font-mono text-gray-300 max-h-24 overflow-y-auto space-y-0.5 font-semibold">
                    {importResults.emails.map((e, idx) => (
                      <div key={idx} className="text-emerald-400">✓ {e} (оповіщено)</div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
