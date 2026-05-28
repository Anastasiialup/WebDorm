'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import toast from 'react-hot-toast';

interface Inventory {
  id: string;
  name: string;
  description: string | null;
  category: 'FURNITURE' | 'ELECTRONICS' | 'APPLIANCE' | 'BEDDING' | 'CLEANING' | 'OTHER';
  status: 'AVAILABLE' | 'IN_USE' | 'UNDER_REPAIR' | 'DECOMMISSIONED';
  roomId: string | null;
  serialNumber: string | null;
  room?: {
    id: string;
    number: string;
    floor: {
      dormitory: { name: string };
    };
  } | null;
}

export default function AdminInventoryPage() {
  const [items, setItems] = useState<Inventory[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Inventory | null>(null);

  const [page, setPage] = useState(0);
  const itemsPerPage = 10;

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    category: 'FURNITURE',
    status: 'AVAILABLE',
    serialNumber: '',
  });

  useEffect(() => {
    loadItems();
  }, []);

  async function loadItems() {
    setLoading(true);
    try {
      const res = await apiFetch<Inventory[]>('api/inventory');
      setItems(res);
    } catch (e) {
      toast.error('Помилка завантаження інвентарю');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (editingItem) {
        await apiFetch(`api/inventory/${editingItem.id}`, {
          method: 'PATCH',
          body: formData,
        });
        toast.success('Інвентар оновлено');
      } else {
        await apiFetch('api/inventory', {
          method: 'POST',
          body: formData,
        });
        toast.success('Інвентар додано');
      }
      setIsModalOpen(false);
      loadItems();
    } catch (e) {
      toast.error('Помилка збереження');
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Видалити цей елемент інвентарю назавжди? Можливо, краще змінити статус на "Списано".')) return;
    try {
      await apiFetch(`api/inventory/${id}`, { method: 'DELETE' });
      toast.success('Інвентар видалено');
      loadItems();
    } catch (e) {
      toast.error('Помилка видалення (можливо, немає прав)');
    }
  }

  function openEdit(item: Inventory) {
    setEditingItem(item);
    setFormData({
      name: item.name,
      description: item.description || '',
      category: item.category,
      status: item.status,
      serialNumber: item.serialNumber || '',
    });
    setIsModalOpen(true);
  }

  function openAdd() {
    setEditingItem(null);
    setFormData({
      name: '',
      description: '',
      category: 'FURNITURE',
      status: 'AVAILABLE',
      serialNumber: '',
    });
    setIsModalOpen(true);
  }

  const categoryLabels: Record<string, string> = {
    FURNITURE: 'Меблі',
    ELECTRONICS: 'Електроніка',
    APPLIANCE: 'Побутова техніка',
    BEDDING: 'Постільна білизна',
    CLEANING: 'Господарське приладдя',
    OTHER: 'Інше',
  };

  const statusLabels: Record<string, string> = {
    AVAILABLE: 'Доступно (на складі)',
    IN_USE: 'У використанні',
    UNDER_REPAIR: 'В ремонті',
    DECOMMISSIONED: 'Списано',
  };

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-7xl mx-auto space-y-6 animate-fade-in">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold gradient-text">Інвентар</h1>
            <p className="text-gray-400">Управління майном гуртожитку</p>
          </div>
          <div className="flex gap-4">
            <a href="/dashboard" className="btn-ghost">← Панель керування</a>
            <button onClick={openAdd} className="btn-primary">+ Додати інвентар</button>
          </div>
        </div>

        {/* Inventory Summary */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {Object.entries(categoryLabels).map(([key, label]) => {
            const count = items.filter(item => item.category === key).length;
            return (
              <div key={key} className="card p-4 text-center">
                <div className="text-3xl font-bold text-white mb-1">{count}</div>
                <div className="text-xs text-gray-400 uppercase tracking-wider">{label}</div>
              </div>
            );
          })}
        </div>

        {/* List of Inventory Items */}
        <div className="webdorm-table-wrapper">
          <table className="webdorm-table">
            <thead>
              <tr>
                <th>Назва</th>
                <th>Категорія</th>
                <th>Статус</th>
                <th>Локація</th>
                <th className="text-right">Дії</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="p-8 text-center text-gray-500">Завантаження...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={5} className="p-8 text-center text-gray-500">Немає інвентарю</td></tr>
              ) : (
                items.slice(page * itemsPerPage, (page + 1) * itemsPerPage).map(item => (
                  <tr key={item.id} className="hover:bg-gray-800/30 transition-colors">
                    <td className="p-4">
                      <div className="font-medium text-white">{item.name}</div>
                      <div className="text-xs text-gray-500">{item.serialNumber || 'Без серійного номера'}</div>
                    </td>
                    <td className="p-4">
                      <span className="badge badge-gray">{categoryLabels[item.category]}</span>
                    </td>
                    <td className="p-4">
                      <span className={`badge ${
                        item.status === 'AVAILABLE' ? 'badge-green' : 
                        item.status === 'IN_USE' ? 'badge-indigo' : 
                        item.status === 'UNDER_REPAIR' ? 'badge-yellow' : 'badge-red'
                      }`}>
                        {statusLabels[item.status]}
                      </span>
                    </td>
                    <td className="p-4">
                      {item.room ? `${item.room.floor.dormitory.name}, Кімната ${item.room.number}` : 'На складі'}
                    </td>
                    <td className="p-4 text-right">
                      <button onClick={() => openEdit(item)} className="text-indigo-400 hover:text-indigo-300 mr-3">✎ Редаг.</button>
                      <button onClick={() => handleDelete(item.id)} className="text-red-400 hover:text-red-300">Видалити</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {Math.ceil(items.length / itemsPerPage) > 1 && (
          <div className="flex justify-center gap-2 mt-4">
            <button disabled={page === 0} onClick={() => setPage(p => p - 1)} className="btn-ghost px-3 py-1 bg-gray-800/50">Попередня</button>
            <span className="px-4 py-1 text-sm flex items-center text-gray-400">Сторінка {page + 1} з {Math.ceil(items.length / itemsPerPage)}</span>
            <button disabled={page >= Math.ceil(items.length / itemsPerPage) - 1} onClick={() => setPage(p => p + 1)} className="btn-ghost px-3 py-1 bg-gray-800/50">Наступна</button>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="card w-full max-w-lg p-6 space-y-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-800 pb-4">
              <h2 className="text-2xl font-bold">{editingItem ? 'Редагувати інвентар' : 'Додати інвентар'}</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-500 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="label">Назва (модель)</label>
                <input required type="text" className="input" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="Шафа двостулкова" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Категорія</label>
                  <select className="input" value={formData.category} onChange={e => setFormData({...formData, category: e.target.value as any})}>
                    {Object.entries(categoryLabels).map(([key, label]) => (
                      <option key={key} value={key}>{label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Статус</label>
                  <select className="input" value={formData.status} onChange={e => setFormData({...formData, status: e.target.value as any})}>
                    {Object.entries(statusLabels).map(([key, label]) => (
                      <option key={key} value={key}>{label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="label">Серійний або інвентарний номер</label>
                <input type="text" className="input" value={formData.serialNumber} onChange={e => setFormData({...formData, serialNumber: e.target.value})} placeholder="INV-12345" />
              </div>

              <div>
                <label className="label">Опис</label>
                <textarea className="input" rows={2} value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} placeholder="Стан, особливості..." />
              </div>

              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn-secondary flex-1">Скасувати</button>
                <button type="submit" className="btn-primary flex-1">Зберегти</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
