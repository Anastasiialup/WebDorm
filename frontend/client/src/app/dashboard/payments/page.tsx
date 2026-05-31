'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import toast from 'react-hot-toast';

interface Charge {
  id: string;
  type: 'RENT' | 'UTILITIES' | 'FINE' | 'DEPOSIT' | 'OTHER';
  amount: number;
  description: string | null;
  dueDate: string;
  period: string | null;
  isPaid: boolean;
}

interface UserPrefs {
  id: string;
  notifyViaTelegram: boolean;
  notifyViaEmail: boolean;
  hasTuitionDebt: boolean;
  tuitionDebtMessage: string | null;
  iban?: string;
  recipientName?: string;
}

const typeLabels: Record<string, string> = {
  RENT: 'Проживання',
  UTILITIES: 'Комунальні послуги',
  FINE: 'Штраф',
  DEPOSIT: 'Депозит',
  OTHER: 'Інше',
};

export default function StudentPaymentsPage() {
  const [charges, setCharges] = useState<Charge[]>([]);
  const [user, setUser] = useState<UserPrefs | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingPrefs, setUpdatingPrefs] = useState(false);
  const [activeTab, setActiveTab] = useState<'PENDING' | 'HISTORY'>('PENDING');
  const [checkingOut, setCheckingOut] = useState<string | null>(null);
  const [loadingAdvance, setLoadingAdvance] = useState<number | null>(null);

  useEffect(() => {
    // Check for success param from Stripe redirect
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('success') === 'true') {
      toast.success('Оплата успішно пройшла! Термін проживання подовжено.', { duration: 5000 });
      // Remove success param from URL to prevent duplicate toasts
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const res = await apiFetch<{ charges: Charge[]; user: UserPrefs }>('api/finance/student');
      setCharges(res.charges || []);
      setUser(res.user);
    } catch (e) {
      toast.error('Помилка завантаження рахунків');
    } finally {
      setLoading(false);
    }
  }

  async function handlePrefChange(channel: 'telegram' | 'email', checked: boolean) {
    if (!user) return;
    setUpdatingPrefs(true);

    const updatedPrefs = {
      notifyViaTelegram: channel === 'telegram' ? checked : user.notifyViaTelegram,
      notifyViaEmail: channel === 'email' ? checked : user.notifyViaEmail,
    };

    try {
      await apiFetch('api/finance/notification/preferences', {
        method: 'PATCH',
        body: updatedPrefs,
      });
      setUser({ ...user, ...updatedPrefs });
      toast.success('Налаштування сповіщень збережено');
    } catch (e) {
      toast.error('Не вдалося зберегти налаштування');
    } finally {
      setUpdatingPrefs(false);
    }
  }

  async function handleStripeCheckout(chargeId: string) {
    setCheckingOut(chargeId);
    try {
      const currentUrl = window.location.origin + window.location.pathname;
      const res = await apiFetch<{ url: string }>(`api/finance/checkout/${chargeId}`, {
        method: 'POST',
        body: {
          successUrl: currentUrl, // We will actually handle redirect in backend to verify, but pass it anyway
          cancelUrl: currentUrl,
        },
      });
      if (res.url) {
        window.location.href = res.url;
      }
    } catch (e: any) {
      toast.error(e.message || 'Помилка при створенні сесії оплати Stripe');
      setCheckingOut(null);
    }
  }

  async function handleAdvanceCheckout(months: number) {
    setLoadingAdvance(months);
    try {
      const currentUrl = window.location.origin + window.location.pathname;
      const res = await apiFetch<{ url: string }>('api/finance/checkout-advance', {
        method: 'POST',
        body: {
          months,
          successUrl: currentUrl,
          cancelUrl: currentUrl,
        },
      });
      if (res.url) {
        window.location.href = res.url;
      }
    } catch (e: any) {
      toast.error(e.message || 'Помилка створення сесії передплати Stripe');
      setLoadingAdvance(null);
    }
  }

  function handleCopyIban() {
    navigator.clipboard.writeText(user?.iban || 'UA883220010000026205327496421');
    toast.success('IBAN успішно скопійовано!');
  }

  if (loading) {
    return <div className="py-20 text-center text-gray-400 font-medium">Завантаження платежів...</div>;
  }

  const unpaidCharges = charges.filter((c) => !c.isPaid);
  const paidCharges = charges.filter((c) => c.isPaid);

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <div className="mb-6">
        <a
          href="/dashboard"
          className="inline-flex items-center gap-2 text-indigo-400 hover:text-indigo-300 font-semibold transition-colors bg-gray-950/95 border border-gray-800 rounded-lg px-4 py-2 hover:bg-gray-900/90 shadow-md"
        >
          ← Повернутися до кабінету
        </a>
      </div>

      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-white mb-2">💳 Мої платежі та рахунки</h1>
        <p className="text-gray-400">Сплачуйте рахунки онлайн через Stripe або переглядайте реквізити для ручного переказу</p>
      </div>

      {user?.hasTuitionDebt && (
        <div className="bg-gray-950/95 border-2 border-red-500/50 bg-red-950/20 p-6 mb-8 rounded-2xl relative overflow-hidden animate-pulse shadow-2xl backdrop-blur-md">
          <div className="flex items-start gap-4">
            <span className="text-4xl">⚠️</span>
            <div className="space-y-2">
              <h3 className="text-lg font-bold text-red-300 uppercase tracking-wide">
                ПОПЕРЕДЖЕННЯ ПРО ВИСЕЛЕННЯ З ГУРТОЖИТКУ!
              </h3>
              <p className="text-sm text-gray-200 leading-relaxed font-semibold">
                {user.tuitionDebtMessage ||
                  'Університет повідомив про наявність у вас заборгованості за навчання. Будь ласка, терміново здійсніть оплату навчання та надайте квитанцію в бухгалтерію!'}
              </p>
              <div className="text-xs font-bold text-red-400">
                Невиплата заборгованості перед університетом веде до негайного анулювання договору проживання.
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-2 space-y-6">
          <div className="bg-gray-950/95 border border-gray-800 rounded-2xl overflow-hidden shadow-2xl backdrop-blur-md flex flex-col">
            <div className="bg-gray-900 border-b border-gray-800 flex items-center justify-between px-2 pt-2">
              <div className="flex">
                <button
                  onClick={() => setActiveTab('PENDING')}
                  className={`px-6 py-3 text-sm font-bold border-b-2 transition-colors ${
                    activeTab === 'PENDING'
                      ? 'border-indigo-500 text-indigo-400'
                      : 'border-transparent text-gray-400 hover:text-gray-300 hover:border-gray-700'
                  }`}
                >
                  Очікують оплати {unpaidCharges.length > 0 && <span className="ml-2 bg-indigo-500/20 text-indigo-300 py-0.5 px-2 rounded-full text-xs">{unpaidCharges.length}</span>}
                </button>
                <button
                  onClick={() => setActiveTab('HISTORY')}
                  className={`px-6 py-3 text-sm font-bold border-b-2 transition-colors ${
                    activeTab === 'HISTORY'
                      ? 'border-emerald-500 text-emerald-400'
                      : 'border-transparent text-gray-400 hover:text-gray-300 hover:border-gray-700'
                  }`}
                >
                  Історія оплат
                </button>
              </div>
            </div>

            <div className="divide-y divide-gray-850 bg-gray-950/50 flex-1">
              {activeTab === 'PENDING' ? (
                unpaidCharges.length === 0 ? (
                  <div className="py-20 text-center text-gray-400 font-semibold italic">У вас немає неоплачених рахунків 🎉</div>
                ) : (
                  unpaidCharges.map((c) => {
                    const isOverdue = !c.isPaid && new Date(c.dueDate) < new Date();
                    return (
                      <div key={c.id} className="p-6 hover:bg-indigo-950/10 transition-colors flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                        <div className="space-y-1.5 flex-1">
                          <div className="flex items-center gap-2">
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
                            {c.period && <span className="text-xs text-indigo-400 font-mono font-bold">({c.period})</span>}
                          </div>
                          <h4 className="text-base font-bold text-white">
                            {c.description || 'Рахунок за послуги гуртожитку'}
                          </h4>
                          <p className="text-xs text-gray-300 font-semibold">
                            Кінцевий термін: <strong className={isOverdue ? 'text-red-400' : 'text-white'}>{new Date(c.dueDate).toLocaleDateString('uk-UA')}</strong>
                          </p>
                        </div>

                        <div className="text-right space-y-3 shrink-0">
                          <div className="text-2xl font-extrabold text-white">{c.amount} ₴</div>
                          <button
                            onClick={() => handleStripeCheckout(c.id)}
                            disabled={checkingOut === c.id}
                            className="w-full bg-[#635BFF] hover:bg-[#4B45D8] disabled:opacity-50 text-white font-semibold py-2 px-4 rounded-lg shadow-lg hover:shadow-[#635BFF]/30 transition-all text-sm flex items-center justify-center gap-2"
                          >
                            {checkingOut === c.id ? (
                              <span className="animate-pulse">Завантаження...</span>
                            ) : (
                              <>
                                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                                  <path d="M11.967 1.637c-4.475 0-8.381 2.502-10.22 6.182a10.963 10.963 0 00-.73 3.978c0 4.542 2.628 8.449 6.438 10.24a10.963 10.963 0 004.512.963c4.475 0 8.381-2.503 10.22-6.182a10.963 10.963 0 00.73-3.978c0-4.542-2.628-8.449-6.438-10.24a10.963 10.963 0 00-4.512-.963zm-4.75 6.002a2.38 2.38 0 114.758 0 2.38 2.38 0 01-4.758 0zM12 18.067a3.867 3.867 0 110-7.734 3.867 3.867 0 010 7.734zm5.534-8.048a2.38 2.38 0 114.758 0 2.38 2.38 0 01-4.758 0z" />
                                </svg>
                                Оплатити Stripe
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )
              ) : (
                paidCharges.length === 0 ? (
                  <div className="py-20 text-center text-gray-400 font-semibold italic">Історія платежів порожня</div>
                ) : (
                  paidCharges.map((c) => (
                    <div key={c.id} className="p-6 hover:bg-emerald-950/10 transition-colors flex justify-between items-center gap-4 opacity-80">
                      <div className="space-y-1.5 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="badge badge-green">Сплачено</span>
                          <span className="text-xs text-gray-400 font-medium">{typeLabels[c.type]}</span>
                        </div>
                        <h4 className="text-sm font-bold text-gray-200 line-through">
                          {c.description || 'Рахунок'}
                        </h4>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-bold text-gray-300">{c.amount} ₴</div>
                        <div className="text-xs text-gray-500 font-medium">Закрито: {new Date(c.dueDate).toLocaleDateString('uk-UA')}</div>
                      </div>
                    </div>
                  ))
                )
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {/* Pay in Advance (Передплата) */}
          <div className="bg-gray-950/95 p-6 border border-indigo-500/30 bg-indigo-950/20 rounded-2xl shadow-2xl backdrop-blur-md space-y-4">
            <h3 className="text-lg font-bold text-white border-b border-gray-800 pb-3 flex items-center gap-2">
              ⚡ Оплатити наперед
            </h3>
            <p className="text-xs text-gray-355 leading-relaxed font-medium">
              Оберіть період передплати. Після оплати ваша дата "Оплачено до" автоматично подовжиться, і нові рахунки не будуть нараховуватись.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={() => handleAdvanceCheckout(3)}
                disabled={loadingAdvance !== null || checkingOut !== null}
                className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold py-3 px-4 rounded-xl text-center shadow-lg transition-all text-xs flex flex-col items-center justify-center gap-1.5 cursor-pointer"
              >
                {loadingAdvance === 3 ? (
                  <span>Завантаження...</span>
                ) : (
                  <>
                    <span>📅 Семестр</span>
                    <span className="font-bold text-[10px] opacity-90">(3 місяці)</span>
                  </>
                )}
              </button>
              <button
                onClick={() => handleAdvanceCheckout(9)}
                disabled={loadingAdvance !== null || checkingOut !== null}
                className="bg-indigo-650 hover:bg-indigo-750 border border-indigo-500/20 disabled:opacity-50 text-white font-semibold py-3 px-4 rounded-xl text-center shadow-lg transition-all text-xs flex flex-col items-center justify-center gap-1.5 cursor-pointer"
              >
                {loadingAdvance === 9 ? (
                  <span>Завантаження...</span>
                ) : (
                  <>
                    <span>👑 Навчальний рік</span>
                    <span className="font-bold text-[10px] opacity-90">(9 місяців)</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Manual IBAN Transfer Info */}
          <div className="bg-gray-950/95 p-6 border border-emerald-500/30 bg-emerald-950/10 rounded-2xl shadow-2xl backdrop-blur-md space-y-4">
            <h3 className="text-lg font-bold text-white border-b border-gray-800 pb-3 flex items-center gap-2">
              🏛️ Оплата за реквізитами
            </h3>
            <p className="text-xs text-gray-350 leading-relaxed font-medium">
              Якщо ви не хочете платити через платіжний шлюз, ви можете зробити прямий банківський переказ у своєму додатку (Приват24, monobank тощо).
            </p>

            <div className="space-y-3 pt-2">
              <div>
                <div className="text-xs text-gray-400 mb-1 font-semibold">Одержувач:</div>
                <div className="text-sm text-white font-bold bg-gray-900 px-3 py-2 rounded-lg border border-gray-800">
                  {user?.recipientName || 'Іван (Рахунок гуртожитку)'}
                </div>
              </div>
              
              <div>
                <div className="text-xs text-gray-400 mb-1 font-semibold">IBAN:</div>
                <div className="flex items-center gap-2">
                  <div className="text-sm text-emerald-400 font-mono font-bold bg-gray-900 px-3 py-2 rounded-lg border border-gray-800 flex-1 truncate">
                    {user?.iban || 'UA883220010000026205327496421'}
                  </div>
                  <button 
                    onClick={handleCopyIban}
                    className="p-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg transition-colors border border-gray-700"
                    title="Скопіювати IBAN"
                  >
                    📋
                  </button>
                </div>
              </div>

              <div>
                <div className="text-xs text-gray-400 mb-1 font-semibold">Призначення платежу:</div>
                <div className="text-sm text-gray-300 font-medium bg-gray-900 px-3 py-2 rounded-lg border border-gray-800 italic">
                  Оплата за послуги гуртожитку (вкажіть ваші ПІБ)
                </div>
              </div>
            </div>
            <div className="pt-2 text-[10px] text-amber-500 leading-relaxed border-t border-gray-850 font-medium">
              * Увага: перевірка ручних переказів бухгалтерією може займати до 3-х робочих днів. Для миттєвого зарахування використовуйте Stripe.
            </div>
          </div>

          {/* Notifications Preference Panel */}
          <div className="bg-gray-950/95 p-6 border border-indigo-500/30 bg-indigo-950/20 rounded-2xl shadow-2xl backdrop-blur-md space-y-4">
            <h3 className="text-lg font-bold text-white border-b border-gray-800 pb-3 flex items-center gap-2">
              🔔 Сповіщення
            </h3>
            <div className="space-y-4 pt-2">
              <label className="flex items-center gap-3 cursor-pointer text-sm text-gray-300 select-none hover:text-white transition-colors">
                <input
                  type="checkbox"
                  disabled={updatingPrefs}
                  checked={user?.notifyViaTelegram || false}
                  onChange={(e) => handlePrefChange('telegram', e.target.checked)}
                  className="w-4 h-4 bg-gray-900 border-gray-800 rounded focus:ring-indigo-500 text-indigo-600 cursor-pointer disabled:opacity-50"
                />
                <div>
                  <div className="font-bold text-white">У Telegram боті</div>
                </div>
              </label>

              <label className="flex items-center gap-3 cursor-pointer text-sm text-gray-300 select-none hover:text-white transition-colors">
                <input
                  type="checkbox"
                  disabled={updatingPrefs}
                  checked={user?.notifyViaEmail || false}
                  onChange={(e) => handlePrefChange('email', e.target.checked)}
                  className="w-4 h-4 bg-gray-900 border-gray-800 rounded focus:ring-indigo-500 text-indigo-600 cursor-pointer disabled:opacity-50"
                />
                <div>
                  <div className="font-bold text-white">На E-mail</div>
                </div>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
