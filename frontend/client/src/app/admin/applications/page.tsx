'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import toast from 'react-hot-toast';

interface User {
  firstName: string;
  lastName: string;
  email: string;
}

interface Application {
  id: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  requestedAt: string;
  user: User;
  applicationDocUrl?: string;
  passportUrl?: string;
  idCodeUrl?: string;
  photo3x4Url?: string;
  medicalCertUrl?: string;
  benefitCertUrl?: string;
  adminNote?: string;
  type?: 'SETTLEMENT' | 'EVICTION';
}

const statusLabels: Record<string, string> = {
  PENDING: 'ОЧІКУЄ',
  APPROVED: 'СХВАЛЕНО',
  REJECTED: 'ВІДХИЛЕНО'
};

export default function AdminApplicationsPage() {
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);
  const [adminNote, setAdminNote] = useState('');

  const [page, setPage] = useState(0);
  const itemsPerPage = 10;

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000); // Polling every 30s
    return () => clearInterval(interval);
  }, []);

  async function load() {
    try {
      const data = await apiFetch<Application[]>('api/applications');
      setApps(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function deleteApp(id: string) {
    if (!confirm('Ви впевнені, що хочете видалити цю заяву?')) return;
    try {
      await apiFetch(`api/applications/${id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      toast.error('Помилка видалення');
    }
  }

  async function updateStatus(id: string, status: 'APPROVED' | 'REJECTED') {
    try {
      await apiFetch(`api/applications/${id}/status`, {
        method: 'PATCH',
        body: { status, adminNote },
      });
      setSelectedApp(null);
      setAdminNote('');
      load();
    } catch (e) {
      toast.error('Помилка оновлення статусу');
    }
  }

  if (loading) return <div className="p-10 text-center">Завантаження...</div>;

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-6xl mx-auto space-y-8 animate-fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold gradient-text">Керування заявами</h1>
            <p className="text-gray-400">Розгляд заявок на поселення до гуртожитку</p>
          </div>
          <a href="/dashboard" className="btn-ghost">← Панель керування</a>
        </div>

        <div className="webdorm-table-wrapper">
          <table className="webdorm-table">
            <thead>
              <tr>
                <th>Студент</th>
                <th>Тип</th>
                <th>Дата подачі</th>
                <th>Документи</th>
                <th>Статус</th>
                <th className="text-right">Дія</th>
              </tr>
            </thead>
            <tbody>
              {apps.slice(page * itemsPerPage, (page + 1) * itemsPerPage).map((app) => (
                <tr key={app.id} className="hover:bg-gray-800/30 transition-colors">
                  <td className="px-6 py-4">
                    <div className="font-bold text-gray-100">{app.user.firstName} {app.user.lastName}</div>
                    <div className="text-xs text-gray-500">{app.user.email}</div>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-300">
                    {app.type === 'EVICTION' ? (
                      <span className="badge badge-yellow">Виселення</span>
                    ) : (
                      <span className="badge badge-green">Поселення</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-300">
                    {new Date(app.requestedAt).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2">
                       {app.applicationDocUrl && <span title="Підписана заява (.p7s)">✍️</span>}
                       {app.type === 'SETTLEMENT' && (
                         <>
                           {app.passportUrl && <span title="Паспорт">🛂</span>}
                           {app.idCodeUrl && <span title="Код">📄</span>}
                           {app.photo3x4Url && <span title="Фото">📸</span>}
                           {app.medicalCertUrl && <span title="Мед. довідка">🏥</span>}
                           {app.benefitCertUrl && <span title="Пільги">⭐</span>}
                         </>
                       )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                     <span className={`badge ${
                       app.status === 'APPROVED' ? 'badge-green' : 
                       app.status === 'REJECTED' ? 'badge-red' : 
                       'badge-yellow'
                     }`}>
                       {statusLabels[app.status] || app.status}
                     </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end gap-2">
                      <button 
                        onClick={() => setSelectedApp(app)}
                        className="btn-secondary py-1 px-3 text-xs"
                      >
                        Розглянути
                      </button>
                      <button 
                        onClick={() => deleteApp(app.id)}
                        className="btn-danger py-1 px-3 text-xs opacity-50 hover:opacity-100"
                      >
                        Видалити
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {apps.length === 0 && <div className="p-10 text-center text-gray-500">Заявок поки немає</div>}
        </div>

        {/* Pagination */}
        {Math.ceil(apps.length / itemsPerPage) > 1 && (
          <div className="flex justify-center gap-2 mt-4">
            <button disabled={page === 0} onClick={() => setPage(p => p - 1)} className="btn-ghost px-3 py-1 bg-gray-800/50">Попередня</button>
            <span className="px-4 py-1 text-sm flex items-center text-gray-400">Сторінка {page + 1} з {Math.ceil(apps.length / itemsPerPage)}</span>
            <button disabled={page >= Math.ceil(apps.length / itemsPerPage) - 1} onClick={() => setPage(p => p + 1)} className="btn-ghost px-3 py-1 bg-gray-800/50">Наступна</button>
          </div>
        )}
      </div>

      {/* Modal for Details */}
      {selectedApp && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 animate-in fade-in zoom-in duration-200">
           <div className="card max-w-2xl w-full p-8 space-y-6 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-gray-800 pb-4">
                 <h2 className="text-xl font-bold text-gray-100">Деталі заяви</h2>
                 <button onClick={() => setSelectedApp(null)} className="text-gray-500 hover:text-white">✕</button>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                 <div>
                    <span className="text-gray-500 uppercase text-xs font-bold">Студент</span>
                    <p className="text-gray-200 font-medium">{selectedApp.user.firstName} {selectedApp.user.lastName}</p>
                 </div>
                 <div>
                    <span className="text-gray-500 uppercase text-xs font-bold">Дата подачі</span>
                    <p className="text-gray-200">{new Date(selectedApp.requestedAt).toLocaleString()}</p>
                 </div>
              </div>

              <div className="space-y-3">
                 <span className="text-gray-500 uppercase text-xs font-bold">Документи для перегляду</span>
                 <div className="grid grid-cols-2 gap-3">
                    <DocumentLink label="Заява (.p7s)" url={selectedApp.applicationDocUrl} />
                    <DocumentLink label="Паспорт" url={selectedApp.passportUrl} />
                    <DocumentLink label="Ідент. код" url={selectedApp.idCodeUrl} />
                    <DocumentLink label="Фото 3x4" url={selectedApp.photo3x4Url} />
                    <DocumentLink label="Мед. довідка" url={selectedApp.medicalCertUrl} />
                    <DocumentLink label="Пільги" url={selectedApp.benefitCertUrl} />
                 </div>
              </div>

              <div className="space-y-2">
                 <label className="text-xs uppercase font-bold text-gray-500">Примітка адміністратора</label>
                 <textarea 
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    className="input min-h-[100px]"
                    placeholder="Напишіть причину відмови або деталі схвалення..."
                 />
              </div>

              <div className="flex gap-4 pt-4">
                 <button 
                   onClick={() => deleteApp(selectedApp.id)}
                   className="text-red-500 text-xs hover:underline mr-auto"
                 >
                   Видалити назавжди
                 </button>
                 <button 
                   onClick={() => updateStatus(selectedApp.id, 'REJECTED')}
                   className="btn-danger flex-1"
                 >
                   Відхилити
                 </button>
                 <button 
                   onClick={() => updateStatus(selectedApp.id, 'APPROVED')}
                   className="btn-primary flex-1 bg-green-600 border-green-500"
                 >
                   Схвалити заяву
                 </button>
              </div>
           </div>
        </div>
      )}
    </div>
  );
}

function DocumentLink({ label, url }: { label: string, url?: string }) {
  if (!url) return (
    <div className="p-3 bg-gray-900/50 rounded-xl border border-gray-800 text-gray-600 flex items-center justify-between text-sm opacity-50">
       <span>{label}</span>
       <span className="text-[10px]">Відсутній</span>
    </div>
  );

  const isEncrypted = url.includes('iv=') && url.includes('tag=');

  if (isEncrypted) {
    return (
      <button
        onClick={async () => {
          const { openDocument } = await import('@/lib/documents');
          await openDocument(url);
        }}
        className="p-3 bg-indigo-600/10 rounded-xl border border-indigo-500/30 text-indigo-300 flex items-center justify-between text-sm hover:bg-indigo-600/20 transition-colors w-full text-left cursor-pointer"
      >
         <span>{label}</span>
         <span className="text-xs">👁️ Перегляд</span>
      </button>
    );
  }

  return (
    <a 
      href={url} 
      target="_blank" 
      className="p-3 bg-indigo-600/10 rounded-xl border border-indigo-500/30 text-indigo-300 flex items-center justify-between text-sm hover:bg-indigo-600/20 transition-colors"
    >
       <span>{label}</span>
       <span className="text-xs">👁️ Перегляд</span>
    </a>
  );
}

