'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import toast from 'react-hot-toast';

interface Charge {
  id: string;
  residentId: string;
  type: 'RENT' | 'UTILITIES' | 'FINE' | 'DEPOSIT' | 'OTHER';
  amount: number;
  description: string | null;
  dueDate: string;
  isPaid: boolean;
  resident?: {
    id: string;
    studentId: string;
    user: {
      firstName: string;
      lastName: string;
      email: string;
    };
    room?: {
      number: string;
      floor: {
        dormitory: {
          name: string;
        };
      };
    };
  } | null;
}

interface Summary {
  totalCollected: number;
  totalPending: number;
  collectedByType: Record<string, number>;
  pendingByType: Record<string, number>;
}

const typeLabels: Record<string, string> = {
  RENT: 'Проживання',
  UTILITIES: 'Комунальні послуги',
  FINE: 'Штрафи',
  DEPOSIT: 'Депозити',
  OTHER: 'Інше',
};

export default function FinanceReportsPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [charges, setCharges] = useState<Charge[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const sumRes = await apiFetch<Summary>('api/finance/summary');
      setSummary(sumRes);

      const listRes = await apiFetch<{ charges: Charge[] }>('api/finance?take=100');
      setCharges(listRes.charges || []);
    } catch (e) {
      toast.error('Помилка завантаження фінансових звітів');
    } finally {
      setLoading(false);
    }
  }

  async function handleExportExcel() {
    const toastId = toast.loading('Завантаження та підготовка повного звіту...');
    try {
      const listRes = await apiFetch<{ charges: Charge[] }>('api/finance?take=100000');
      const allCharges = listRes.charges || [];

      if (allCharges.length === 0) {
        toast.dismiss(toastId);
        toast.error('Немає даних для експорту');
        return;
      }

      const headers = [
        'Студент',
        'Email',
        'Гуртожиток',
        'Кімната',
        'Тип платежу',
        'Призначення',
        'Сума (грн)',
        'Термін оплати',
        'Статус',
      ];

      const rows = allCharges.map((c) => [
        `${c.resident?.user.lastName || ''} ${c.resident?.user.firstName || ''}`,
        c.resident?.user.email || '',
        c.resident?.room?.floor.dormitory.name || '',
        c.resident?.room?.number || '',
        typeLabels[c.type] || c.type,
        c.description || '',
        c.amount,
        new Date(c.dueDate).toLocaleDateString('uk-UA'),
        c.isPaid ? 'Сплачено' : 'Не сплачено',
      ]);

      const csvContent =
        '\uFEFF' +
        [
          headers.join(';'),
          ...rows.map((row) =>
            row.map((val) => `"${String(val).replace(/"/g, '""')}"`).join(';')
          ),
        ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute(
        'download',
        `WebDorm_Finance_Full_Report_${new Date().toISOString().slice(0, 10)}.csv`
      );
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast.dismiss(toastId);
      toast.success('Повний звіт успішно експортовано в Excel CSV!');
    } catch (e) {
      toast.dismiss(toastId);
      toast.error('Помилка при експортуванні звіту');
    }
  }

  if (loading) {
    return <div className="py-20 text-center text-gray-400 font-medium">Завантаження звітів...</div>;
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

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white mb-2">📊 Фінансові звіти</h1>
          <p className="text-gray-400">Аналітика надходжень, баланс та експорт у Microsoft Excel</p>
        </div>
        <button
          onClick={handleExportExcel}
          className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-5 py-2.5 rounded-lg shadow-lg hover:shadow-emerald-500/20 transition-all duration-300 transform hover:-translate-y-0.5 flex items-center gap-2"
        >
          📥 Експортувати в Excel
        </button>
      </div>

      {/* Stats Summary Panel */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="bg-gray-950/95 p-6 border border-emerald-500/30 bg-emerald-950/40 rounded-2xl relative overflow-hidden shadow-2xl backdrop-blur-md">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 rounded-bl-full flex items-center justify-center font-bold text-3xl text-emerald-400">
            ₴
          </div>
          <h3 className="text-sm font-semibold uppercase text-emerald-300 tracking-wider mb-2">Зібрано коштів</h3>
          <div className="text-4xl font-extrabold text-white mb-4">
            {summary?.totalCollected.toLocaleString('uk-UA')} ₴
          </div>
          <p className="text-xs text-gray-400">Сума успішно підтверджених та оплачених рахунків</p>
        </div>

        <div className="bg-gray-950/95 p-6 border border-amber-500/30 bg-amber-950/40 rounded-2xl relative overflow-hidden shadow-2xl backdrop-blur-md">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/10 rounded-bl-full flex items-center justify-center font-bold text-3xl text-amber-400">
            ⏳
          </div>
          <h3 className="text-sm font-semibold uppercase text-amber-300 tracking-wider mb-2">Очікується до сплати</h3>
          <div className="text-4xl font-extrabold text-white mb-4">
            {summary?.totalPending.toLocaleString('uk-UA')} ₴
          </div>
          <p className="text-xs text-gray-400">Загальна сума рахунків, які очікують на оплату</p>
        </div>
      </div>

      {/* Group Breakdown Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
        <div className="bg-gray-950/95 p-6 border border-gray-800 rounded-2xl shadow-2xl backdrop-blur-md">
          <h3 className="text-lg font-bold text-white mb-4 border-b border-gray-850 pb-3 flex items-center gap-2">
            <span className="text-emerald-400">●</span> Отримано за категоріями
          </h3>
          <div className="space-y-4">
            {Object.keys(typeLabels).map((key) => {
              const amount = summary?.collectedByType[key] || 0;
              const percent =
                summary?.totalCollected && summary.totalCollected > 0
                  ? (amount / summary.totalCollected) * 100
                  : 0;

              return (
                <div key={key}>
                  <div className="flex justify-between text-sm text-gray-200 mb-1">
                    <span>{typeLabels[key]}</span>
                    <span className="font-semibold text-white">{amount.toLocaleString('uk-UA')} ₴</span>
                  </div>
                  <div className="w-full bg-gray-900 rounded-full h-2">
                    <div
                      className="bg-emerald-500 h-2 rounded-full"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-gray-950/95 p-6 border border-gray-800 rounded-2xl shadow-2xl backdrop-blur-md">
          <h3 className="text-lg font-bold text-white mb-4 border-b border-gray-850 pb-3 flex items-center gap-2">
            <span className="text-amber-400">●</span> Очікується за категоріями
          </h3>
          <div className="space-y-4">
            {Object.keys(typeLabels).map((key) => {
              const amount = summary?.pendingByType[key] || 0;
              const percent =
                summary?.totalPending && summary.totalPending > 0
                  ? (amount / summary.totalPending) * 100
                  : 0;

              return (
                <div key={key}>
                  <div className="flex justify-between text-sm text-gray-200 mb-1">
                    <span>{typeLabels[key]}</span>
                    <span className="font-semibold text-white">{amount.toLocaleString('uk-UA')} ₴</span>
                  </div>
                  <div className="w-full bg-gray-900 rounded-full h-2">
                    <div
                      className="bg-amber-500 h-2 rounded-full"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Transaction Log Table */}
      <div className="bg-gray-950/95 border border-gray-800 rounded-2xl overflow-hidden shadow-2xl backdrop-blur-md">
        <div className="bg-gray-900 px-6 py-4 border-b border-gray-800 flex justify-between items-center">
          <h3 className="text-lg font-bold text-white">📋 Журнал останніх транзакцій (до 100)</h3>
          <button
            onClick={loadData}
            className="text-indigo-400 hover:text-indigo-300 text-sm font-semibold transition-colors"
          >
            ↻ Оновити дані
          </button>
        </div>
        {charges.length === 0 ? (
          <div className="py-12 text-center text-gray-500">Немає жодного запису</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-900 border-b border-gray-800 text-gray-300 text-xs font-semibold uppercase tracking-wider">
                  <th className="px-6 py-4">Студент</th>
                  <th className="px-6 py-4">Тип платежу</th>
                  <th className="px-6 py-4">Сума</th>
                  <th className="px-6 py-4">Опис призначення</th>
                  <th className="px-6 py-4">Термін оплати</th>
                  <th className="px-6 py-4">Статус</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-850">
                {charges.map((c) => {
                  const s = c.resident?.user;
                  const room = c.resident?.room;
                  return (
                    <tr key={c.id} className="hover:bg-indigo-950/20 bg-gray-950/50 transition-colors">
                      <td className="px-6 py-4">
                        {s ? (
                          <div>
                            <div className="font-semibold text-white">
                              {s.lastName} {s.firstName}
                            </div>
                            <div className="text-xs text-gray-300 font-medium">
                              {room ? `${room.floor.dormitory.name}, к. ${room.number}` : 'Не заселений'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-gray-500">Невідомо</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm font-semibold text-gray-200">
                          {typeLabels[c.type] || c.type}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-extrabold text-white text-base">{c.amount} ₴</div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-200 font-medium">
                        {c.description || <span className="italic text-gray-500 font-normal">без призначення</span>}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-200 font-semibold">
                        {new Date(c.dueDate).toLocaleDateString('uk-UA')}
                      </td>
                      <td className="px-6 py-4">
                        {c.isPaid ? (
                          <span className="badge badge-green">Сплачено</span>
                        ) : (
                          <span className="badge badge-yellow">Очікує</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
