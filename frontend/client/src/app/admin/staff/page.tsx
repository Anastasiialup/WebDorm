'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import toast from 'react-hot-toast';

interface DormitoryOption {
  id: string;
  name: string;
}

interface StaffData {
  id: string;
  firstName: string;
  lastName: string;
  patronymic: string;
  email: string;
  phone: string;
  role: string;
  isActive: boolean;
  managedDormitories?: { id: string; name: string }[];
}

export default function AdminStaffPage() {
  const [staff, setStaff] = useState<StaffData[]>([]);
  const [dormitories, setDormitories] = useState<DormitoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const take = 10;

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<StaffData> & { managedDormitoryIds?: string[]; password?: string }>({});

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    email: '',
    firstName: '',
    lastName: '',
    patronymic: '',
    role: 'WATCHMAN',
    password: '',
    managedDormitoryIds: [] as string[],
  });

  const ROLE_OPTIONS = [
    { value: 'ADMIN', label: 'Адміністратор' },
    { value: 'WATCHMAN', label: 'Вахтер' },
    { value: 'ACCOUNTANT', label: 'Бухгалтер' },
    { value: 'MASTER', label: 'Майстер' },
  ];

  useEffect(() => {
    load();
    loadDormitories();
  }, [page, search]);

  async function loadDormitories() {
    try {
      const res = await apiFetch<DormitoryOption[]>('api/dormitories');
      setDormitories(res);
    } catch {
      /* admin only */
    }
  }

  async function load() {
    setLoading(true);
    try {
      const skip = page * take;
      const res = await apiFetch<{ data: StaffData[]; total: number }>(
        `api/admin/users/staff?skip=${skip}&take=${take}&search=${encodeURIComponent(search)}`,
      );
      setStaff(res.data);
      setTotal(res.total);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  function toggleDormSelection(
    ids: string[],
    dormId: string,
    checked: boolean,
  ): string[] {
    if (checked) return [...ids, dormId];
    return ids.filter((id) => id !== dormId);
  }

  async function handleUpdate(id: string) {
    try {
      const body: Record<string, unknown> = { ...editForm };
      if (editForm.managedDormitoryIds !== undefined) {
        body.managedDormitoryIds = editForm.managedDormitoryIds;
      }
      await apiFetch(`api/admin/users/${id}`, {
        method: 'PATCH',
        body,
      });
      setEditingId(null);
      toast.success('Збережено');
      load();
    } catch {
      toast.error('Помилка оновлення');
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Видалити співробітника назавжди?')) return;
    try {
      await apiFetch(`api/admin/users/${id}`, { method: 'DELETE' });
      load();
    } catch {
      toast.error('Помилка видалення');
    }
  }

  async function handleAdd() {
    try {
      await apiFetch(`api/admin/users`, {
        method: 'POST',
        body: {
          email: addForm.email,
          firstName: addForm.firstName,
          lastName: addForm.lastName,
          patronymic: addForm.patronymic,
          role: addForm.role,
          password: addForm.password || 'ChangeMe123!',
          managedDormitoryIds: addForm.managedDormitoryIds,
        },
      });
      setIsAddModalOpen(false);
      setAddForm({
        email: '',
        firstName: '',
        lastName: '',
        patronymic: '',
        role: 'WATCHMAN',
        password: '',
        managedDormitoryIds: [],
      });
      toast.success('Співробітника додано');
      load();
    } catch {
      toast.error('Помилка створення');
    }
  }

  const totalPages = Math.ceil(total / take);

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-7xl mx-auto space-y-6 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold gradient-text">Персонал гуртожитку</h1>
            <p className="text-gray-400">Керування працівниками та призначення гуртожитків</p>
          </div>
          <div className="flex gap-4">
            <button onClick={() => setIsAddModalOpen(true)} className="btn-primary">
              + Додати співробітника
            </button>
            <a href="/dashboard" className="btn-ghost">
              ← Панель керування
            </a>
          </div>
        </div>

        <div className="card p-6 flex flex-col gap-4">
          <div className="flex gap-4 items-center justify-between">
            <input
              type="text"
              placeholder="Пошук за ПІБ або Email..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              className="input max-w-sm"
            />
            <div className="text-sm text-gray-400">
              Всього записів: <span className="font-bold text-white">{total}</span>
            </div>
          </div>

          <div className="webdorm-table-wrapper">
            <table className="webdorm-table">
              <thead>
                <tr>
                  <th>ПІБ</th>
                  <th>Email</th>
                  <th>Телефон</th>
                  <th>Роль</th>
                  <th>Гуртожитки</th>
                  <th className="text-right">Дії</th>
                </tr>
              </thead>
              <tbody>
                {loading && staff.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-10">
                      Завантаження...
                    </td>
                  </tr>
                ) : staff.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-10 text-gray-500">
                      Нічого не знайдено
                    </td>
                  </tr>
                ) : (
                  staff.map((s) => (
                    <tr key={s.id}>
                      <td>
                        {editingId === s.id ? (
                          <div className="flex gap-1 flex-col">
                            <input
                              className="input py-1 text-xs"
                              value={editForm.firstName ?? s.firstName ?? ''}
                              onChange={(e) =>
                                setEditForm({ ...editForm, firstName: e.target.value })
                              }
                              placeholder="Ім'я"
                            />
                            <input
                              className="input py-1 text-xs"
                              value={editForm.patronymic ?? s.patronymic ?? ''}
                              onChange={(e) =>
                                setEditForm({ ...editForm, patronymic: e.target.value })
                              }
                              placeholder="По батькові"
                            />
                            <input
                              className="input py-1 text-xs"
                              value={editForm.lastName ?? s.lastName ?? ''}
                              onChange={(e) =>
                                setEditForm({ ...editForm, lastName: e.target.value })
                              }
                              placeholder="Прізвище"
                            />
                          </div>
                        ) : (
                          <div className="font-bold text-gray-100">
                            {s.firstName} {s.patronymic} {s.lastName}
                          </div>
                        )}
                      </td>
                      <td>
                        {editingId === s.id ? (
                          <input
                            className="input py-1 text-xs"
                            value={editForm.email ?? s.email ?? ''}
                            onChange={(e) =>
                              setEditForm({ ...editForm, email: e.target.value })
                            }
                          />
                        ) : (
                          <div className="text-sm text-gray-300">{s.email}</div>
                        )}
                      </td>
                      <td>
                        {editingId === s.id ? (
                          <input
                            className="input py-1 text-xs"
                            value={editForm.phone ?? s.phone ?? ''}
                            onChange={(e) =>
                              setEditForm({ ...editForm, phone: e.target.value })
                            }
                          />
                        ) : (
                          <div className="text-xs text-gray-500">{s.phone || '—'}</div>
                        )}
                      </td>
                      <td>
                        {editingId === s.id ? (
                          <select
                            className="input py-1 text-xs"
                            value={editForm.role ?? s.role}
                            onChange={(e) =>
                              setEditForm({ ...editForm, role: e.target.value })
                            }
                          >
                            {ROLE_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="badge badge-purple">
                            {ROLE_OPTIONS.find((o) => o.value === s.role)?.label || s.role}
                          </span>
                        )}
                      </td>
                      <td>
                        {editingId === s.id ? (
                          <div className="flex flex-col gap-1 max-h-32 overflow-y-auto">
                            {dormitories.map((d) => {
                              const selected = (
                                editForm.managedDormitoryIds ??
                                s.managedDormitories?.map((x) => x.id) ??
                                []
                              ).includes(d.id);
                              return (
                                <label
                                  key={d.id}
                                  className="flex items-center gap-2 text-xs text-gray-300"
                                >
                                  <input
                                    type="checkbox"
                                    checked={selected}
                                    onChange={(e) =>
                                      setEditForm({
                                        ...editForm,
                                        managedDormitoryIds: toggleDormSelection(
                                          editForm.managedDormitoryIds ??
                                            s.managedDormitories?.map((x) => x.id) ??
                                            [],
                                          d.id,
                                          e.target.checked,
                                        ),
                                      })
                                    }
                                  />
                                  {d.name}
                                </label>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {s.managedDormitories?.length ? (
                              s.managedDormitories.map((d) => (
                                <span key={d.id} className="badge badge-gray text-[10px]">
                                  {d.name}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-gray-500">—</span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="text-right">
                        {editingId === s.id ? (
                          <div className="flex gap-2 justify-end">
                            <button
                              onClick={() => handleUpdate(s.id)}
                              className="text-green-400 hover:text-green-300 text-xs font-bold"
                            >
                              Зберегти
                            </button>
                            <button
                              onClick={() => setEditingId(null)}
                              className="text-gray-400 hover:text-gray-300 text-xs"
                            >
                              Скасувати
                            </button>
                          </div>
                        ) : (
                          <div className="flex gap-2 justify-end">
                            <button
                              onClick={() => {
                                setEditingId(s.id);
                                setEditForm({
                                  managedDormitoryIds:
                                    s.managedDormitories?.map((d) => d.id) ?? [],
                                });
                              }}
                              className="text-indigo-400 hover:text-indigo-300 text-xs"
                            >
                              Редагувати
                            </button>
                            <button
                              onClick={() => handleDelete(s.id)}
                              className="text-red-400 hover:text-red-300 text-xs"
                            >
                              Видалити
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex justify-center gap-2 mt-4">
              <button
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
                className="btn-ghost px-3 py-1 bg-gray-800/50"
              >
                Попередня
              </button>
              <span className="px-4 py-1 text-sm flex items-center text-gray-400">
                Сторінка {page + 1} з {totalPages}
              </span>
              <button
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => p + 1)}
                className="btn-ghost px-3 py-1 bg-gray-800/50"
              >
                Наступна
              </button>
            </div>
          )}
        </div>
      </div>

      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <div className="card w-full max-w-md p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold">Додати співробітника</h2>
            <input
              className="input"
              placeholder="Email"
              value={addForm.email}
              onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
            />
            <input
              className="input"
              placeholder="Ім'я"
              value={addForm.firstName}
              onChange={(e) => setAddForm({ ...addForm, firstName: e.target.value })}
            />
            <input
              className="input"
              placeholder="По батькові"
              value={addForm.patronymic}
              onChange={(e) => setAddForm({ ...addForm, patronymic: e.target.value })}
            />
            <input
              className="input"
              placeholder="Прізвище"
              value={addForm.lastName}
              onChange={(e) => setAddForm({ ...addForm, lastName: e.target.value })}
            />
            <input
              className="input"
              type="password"
              placeholder="Тимчасовий пароль"
              value={addForm.password}
              onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
            />
            <select
              className="input"
              value={addForm.role}
              onChange={(e) => setAddForm({ ...addForm, role: e.target.value })}
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <div>
              <label className="label">Закріплені гуртожитки</label>
              <div className="space-y-2 max-h-40 overflow-y-auto border border-gray-800 rounded-xl p-3">
                {dormitories.map((d) => (
                  <label key={d.id} className="flex items-center gap-2 text-sm text-gray-300">
                    <input
                      type="checkbox"
                      checked={addForm.managedDormitoryIds.includes(d.id)}
                      onChange={(e) =>
                        setAddForm({
                          ...addForm,
                          managedDormitoryIds: toggleDormSelection(
                            addForm.managedDormitoryIds,
                            d.id,
                            e.target.checked,
                          ),
                        })
                      }
                    />
                    {d.name}
                  </label>
                ))}
              </div>
            </div>
            <div className="flex gap-2 pt-4">
              <button onClick={() => setIsAddModalOpen(false)} className="btn-ghost flex-1">
                Скасувати
              </button>
              <button onClick={handleAdd} className="btn-primary flex-1">
                Створити
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
