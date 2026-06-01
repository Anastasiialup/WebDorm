'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import toast from 'react-hot-toast';

interface Dormitory {
  id: string;
  name: string;
}

interface Charge {
  id: string;
  residentId: string;
  type: 'RENT' | 'UTILITIES' | 'FINE' | 'DEPOSIT' | 'OTHER';
  amount: number;
  description: string | null;
  dueDate: string;
  period: string | null;
  isPaid: boolean;
  resident?: {
    id: string;
    studentId: string;
    user: {
      firstName: string;
      lastName: string;
      email: string;
      phone: string | null;
    };
    room?: {
      number: string;
      floor: {
        dormitory: {
          id: string;
          name: string;
        };
      };
    };
  } | null;
}

export default function AccountantFinancePage() {
  const [charges, setCharges] = useState<Charge[]>([]);
  const [dormitories, setDormitories] = useState<Dormitory[]>([]);
  const [residents, setResidents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter & Pagination States
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [type, setType] = useState('ALL');
  const [dormitoryId, setDormitoryId] = useState('ALL');
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const take = 10;

  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    residentId: '',
    type: 'RENT',
    amount: '',
    description: '',
    dueDate: '',
    period: '',
  });

  useEffect(() => {
    loadDormitories();
    loadResidents();
  }, []);

  useEffect(() => {
    loadCharges();
  }, [page, search, status, type, dormitoryId]);

  async function loadDormitories() {
    try {
      const res = await apiFetch<Dormitory[]>('api/dormitories');
      setDormitories(res);
    } catch (e) {
      console.error('Error loading dormitories', e);
    }
  }

  async function loadResidents() {
    try {
      const res = await apiFetch<{ data: any[] }>('api/admin/users/residents?take=1000');
      setResidents(res.data || []);
    } catch (e) {
      console.error('Error loading residents', e);
    }
  }

  async function loadCharges() {
    setLoading(true);
    try {
      const skip = page * take;
      const res = await apiFetch<{ charges: Charge[]; total: number }>(
        `api/finance?skip=${skip}&take=${take}&search=${encodeURIComponent(search)}&status=${status}&type=${type}&dormitoryId=${dormitoryId}`
      );
      setCharges(res.charges);
      setTotal(res.total);
    } catch (e) {
      toast.error('Помилка завантаження рахунків');
    } finally {
      setLoading(false);
    }
  }

  async function handleTogglePaid(chargeId: string, currentPaidStatus: boolean) {
    try {
      await apiFetch(`api/finance/${chargeId}`, {
        method: 'PATCH',
        body: { isPaid: !currentPaidStatus },
      });
      toast.success('Статус оплати оновлено');
      loadCharges();
    } catch (e) {
      toast.error('Не вдалося оновити статус');
    }
  }

  async function handleDeleteCharge(chargeId: string) {
    if (!confirm('Ви впевнені, що хочете видалити цей рахунок?')) return;
    try {
      await apiFetch(`api/finance/charges/${chargeId}`, {
        method: 'DELETE',
      });
      toast.success('Рахунок успішно видалено');
      loadCharges();
    } catch (e) {
      toast.error('Не вдалося видалити рахунок');
    }
  }

  async function handleCreateCharge(e: React.FormEvent) {
    e.preventDefault();
    if (!formData.residentId) {
      toast.error('Будь ласка, оберіть мешканця');
      return;
    }
    if (!formData.amount || Number(formData.amount) <= 0) {
      toast.error('Введіть коректну суму');
      return;
    }
    if (!formData.dueDate) {
      toast.error('Оберіть термін оплати');
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch('api/finance', {
        method: 'POST',
        body: {
          residentId: formData.residentId,
          type: formData.type,
          amount: Number(formData.amount),
          description: formData.description,
          dueDate: formData.dueDate,
          period: formData.period || null,
        },
      });
      toast.success('Рахунок успішно виписано');
      setIsModalOpen(false);
      // Reset form
      setFormData({
        residentId: '',
        type: 'RENT',
        amount: '',
        description: '',
        dueDate: '',
        period: '',
      });
      loadCharges();
    } catch (e) {
      toast.error('Помилка при створенні рахунку');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGenerateMonthlyBills() {
    if (!confirm('Ви дійсно бажаєте згенерувати рахунки за поточний місяць для всіх мешканців (з урахуванням пільг та передплат)?')) return;
    try {
      const res = await apiFetch<{ success: boolean; generatedCount: number }>('api/finance/generate-monthly', {
        method: 'POST',
      });
      toast.success(`Успішно згенеровано рахунків: ${res.generatedCount}`);
      loadCharges();
    } catch (e) {
      toast.error('Помилка генерації рахунків');
    }
  }

  const totalPages = Math.ceil(total / take);

  const typeLabels: Record<string, string> = {
    RENT: 'Проживання',
    UTILITIES: 'Комунальні',
    FINE: 'Штраф',
    DEPOSIT: 'Депозит',
    OTHER: 'Інше',
  };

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
          <h1 className="text-3xl font-bold tracking-tight text-white mb-2">💳 Управління платежами</h1>
          <p className="text-gray-400">Перегляд, виписка та підтвердження статусів оплати мешканців</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={handleGenerateMonthlyBills}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium px-5 py-2.5 rounded-lg shadow-lg hover:shadow-emerald-500/20 transition-all duration-300 transform hover:-translate-y-0.5"
          >
            ⚡ Згенерувати рахунки за місяць
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-5 py-2.5 rounded-lg shadow-lg hover:shadow-indigo-500/20 transition-all duration-300 transform hover:-translate-y-0.5"
          >
            ➕ Виписати рахунок
          </button>
        </div>
      </div>

      {/* Filter Card */}
      <div className="bg-gray-950/95 p-6 mb-8 border border-gray-800 rounded-2xl shadow-2xl backdrop-blur-md">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Пошук</label>
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="ПІБ, E-mail або опис..."
              className="w-full bg-gray-900 border border-gray-800 rounded-lg px-4 py-2.5 text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Статус оплати</label>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(0);
              }}
              className="w-full bg-gray-900 border border-gray-800 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 transition-colors"
            >
              <option value="ALL">Всі статуси</option>
              <option value="PAID">Оплачено</option>
              <option value="PENDING">Очікує</option>
              <option value="OVERDUE">Борг (Прострочено)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Тип рахунку</label>
            <select
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                setPage(0);
              }}
              className="w-full bg-gray-900 border border-gray-800 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 transition-colors"
            >
              <option value="ALL">Всі типи</option>
              <option value="RENT">Проживання</option>
              <option value="UTILITIES">Комунальні</option>
              <option value="FINE">Штраф</option>
              <option value="DEPOSIT">Депозит</option>
              <option value="OTHER">Інше</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">Гуртожиток</label>
            <select
              value={dormitoryId}
              onChange={(e) => {
                setDormitoryId(e.target.value);
                setPage(0);
              }}
              className="w-full bg-gray-900 border border-gray-800 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 transition-colors"
            >
              <option value="ALL">Всі гуртожитки</option>
              {dormitories.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-gray-950/95 border border-gray-800 rounded-2xl overflow-hidden shadow-2xl backdrop-blur-md">
        {loading ? (
          <div className="py-20 text-center text-gray-400 font-medium">Завантаження рахунків...</div>
        ) : charges.length === 0 ? (
          <div className="py-20 text-center text-gray-400 font-medium">Жодного рахунку не знайдено за вказаними фільтрами</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-900 border-b border-gray-800 text-gray-300 text-xs font-semibold uppercase tracking-wider">
                  <th className="px-6 py-4">Студент / Кімната</th>
                  <th className="px-6 py-4">Тип рахунку</th>
                  <th className="px-6 py-4">Призначення</th>
                  <th className="px-6 py-4">Сума</th>
                  <th className="px-6 py-4">Термін оплати</th>
                  <th className="px-6 py-4">Статус</th>
                  <th className="px-6 py-4 text-right">Дія</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-850">
                {charges.map((c) => {
                  const student = c.resident?.user;
                  const room = c.resident?.room;
                  const isOverdue = !c.isPaid && new Date(c.dueDate) < new Date();

                  return (
                    <tr key={c.id} className="hover:bg-indigo-950/20 transition-colors bg-gray-950/50">
                      <td className="px-6 py-4">
                        {student ? (
                          <div>
                            <div className="font-semibold text-white">
                              {student.lastName} {student.firstName}
                            </div>
                            <div className="text-xs text-gray-300">
                              {room ? `${room.floor.dormitory.name}, к. ${room.number}` : 'Не заселений'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-gray-500">Невідомо</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`badge ${
                            c.type === 'RENT'
                              ? 'badge-blue'
                              : c.type === 'UTILITIES'
                              ? 'badge-teal'
                              : c.type === 'FINE'
                              ? 'badge-red'
                              : 'badge-yellow'
                          }`}
                        >
                          {typeLabels[c.type]}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-200 max-w-xs truncate font-medium" title={c.description || ''}>
                          {c.description || <span className="text-gray-500 italic">немає опису</span>}
                        </div>
                        {c.period && <div className="text-xs text-indigo-400">Період: {c.period}</div>}
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-bold text-white text-lg">{c.amount} ₴</div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-200 font-medium">
                        {new Date(c.dueDate).toLocaleDateString('uk-UA')}
                      </td>
                      <td className="px-6 py-4">
                        {c.isPaid ? (
                          <span className="badge badge-green">Сплачено</span>
                        ) : isOverdue ? (
                          <span className="badge badge-red border border-red-500/20 bg-red-950/20 animate-pulse font-bold">Борг / Термін минув</span>
                        ) : (
                          <span className="badge badge-yellow">Очікує оплати</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right flex gap-2 justify-end">
                        <button
                          onClick={() => handleTogglePaid(c.id, c.isPaid)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold shadow transition-all duration-300 ${
                            c.isPaid
                              ? 'bg-amber-600/20 hover:bg-amber-600 text-amber-300 hover:text-white border border-amber-500/30'
                              : 'bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/30'
                          }`}
                        >
                          {c.isPaid ? '❌ Відмінити' : '✓ Оплачено'}
                        </button>
                        <button
                          onClick={() => handleDeleteCharge(c.id)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold shadow transition-all duration-300 bg-red-600/20 hover:bg-red-600 text-red-400 hover:text-white border border-red-500/30"
                        >
                          🗑 Видалити
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="bg-gray-900 border-t border-gray-800 px-6 py-4 flex items-center justify-between">
            <span className="text-sm text-gray-400">
              Показано сторінку <strong className="text-white">{page + 1}</strong> з <strong className="text-white">{totalPages}</strong>
            </span>
            <div className="flex gap-2">
              <button
                disabled={page === 0}
                onClick={() => setPage(p => p - 1)}
                className="bg-gray-800 hover:bg-gray-700 disabled:opacity-50 disabled:hover:bg-gray-800 text-white px-3.5 py-1.5 rounded-lg transition-colors border border-gray-700 text-sm font-medium"
              >
                ← Назад
              </button>
              <button
                disabled={page >= totalPages - 1}
                onClick={() => setPage(p => p + 1)}
                className="bg-gray-800 hover:bg-gray-700 disabled:opacity-50 disabled:hover:bg-gray-800 text-white px-3.5 py-1.5 rounded-lg transition-colors border border-gray-700 text-sm font-medium"
              >
                Вперед →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* CREATE CHARGE MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-gray-950 border border-gray-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden transform transition-all">
            <div className="bg-gray-900/80 px-6 py-4 border-b border-gray-800 flex justify-between items-center">
              <h3 className="text-lg font-bold text-white">➕ Виписати рахунок мешканцю</h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-gray-400 hover:text-white transition-colors"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateCharge} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1.5">Мешканець гуртожитку</label>
                <select
                  required
                  value={formData.residentId}
                  onChange={(e) => setFormData({ ...formData, residentId: e.target.value })}
                  className="w-full bg-gray-900 border border-gray-800 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 transition-colors"
                >
                  <option value="">-- Оберіть студента --</option>
                  {residents.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.lastName} {r.firstName} ({r.roomNumber ? `к. ${r.roomNumber}` : 'немає кімнати'}) - {r.email}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">Тип рахунку</label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                    className="w-full bg-gray-900 border border-gray-800 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 transition-colors"
                  >
                    <option value="RENT">Проживання</option>
                    <option value="UTILITIES">Комунальні</option>
                    <option value="FINE">Штраф</option>
                    <option value="DEPOSIT">Депозит</option>
                    <option value="OTHER">Інше</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">Сума (грн)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    placeholder="Наприклад: 800"
                    className="w-full bg-gray-900 border border-gray-800 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">Термін оплати</label>
                  <input
                    type="date"
                    required
                    value={formData.dueDate}
                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                    className="w-full bg-gray-900 border border-gray-800 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-1.5">Період (необов'язково)</label>
                  <input
                    type="text"
                    value={formData.period}
                    onChange={(e) => setFormData({ ...formData, period: e.target.value })}
                    placeholder="Наприклад: 2026-05"
                    className="w-full bg-gray-900 border border-gray-800 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1.5">Опис призначення</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Опишіть призначення платежу..."
                  rows={3}
                  className="w-full bg-gray-900 border border-gray-800 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 transition-colors resize-none"
                />
              </div>

              <div className="pt-4 border-t border-gray-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="bg-gray-800 hover:bg-gray-700 text-white font-medium px-4 py-2 rounded-lg transition-colors border border-gray-700"
                >
                  Скасувати
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-medium px-5 py-2 rounded-lg shadow transition-colors"
                >
                  {submitting ? 'Збереження...' : '✓ Створити'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
