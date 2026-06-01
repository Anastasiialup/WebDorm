'use client';

import { useState, useEffect, useRef } from 'react';
import { apiFetch } from '@/lib/api';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';

interface Application {
  id: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  adminNote?: string;
  applicationDocUrl?: string;
  passportUrl?: string;
  idCodeUrl?: string;
  photo3x4Url?: string;
  medicalCertUrl?: string;
  benefitCertUrl?: string;
}

export default function ApplicationsPage() {
  const [appType, setAppType] = useState<'SETTLEMENT' | 'EVICTION'>('SETTLEMENT');
  const [app, setApp] = useState<Application | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const data = await apiFetch<Application>(`api/applications/my?type=${appType}`);
        setApp(data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    
    load();
    
    // Set up polling every 30 seconds
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, [appType]);

  return (
    <div className="min-h-screen bg-gray-950 p-6 flex flex-col items-center">
      <div className="max-w-3xl w-full flex flex-col gap-6 animate-fade-in mt-10">
        <div className="mb-4">
          <a href="/dashboard" className="btn-ghost inline-flex items-center gap-2">← Назад</a>
        </div>
        
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <h1 className="text-2xl font-bold gradient-text">Заяви</h1>
          <div className="bg-gray-900 rounded-lg p-1 flex">
            <button 
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${appType === 'SETTLEMENT' ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-white'}`}
              onClick={() => setAppType('SETTLEMENT')}
            >
              На поселення
            </button>
            <button 
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${appType === 'EVICTION' ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-white'}`}
              onClick={() => setAppType('EVICTION')}
            >
              На виселення
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center">Завантаження...</div>
        ) : (
          <>
            {/* Status Card */}
            {app && (
              <div className={`card p-6 border-l-4 ${
                app.status === 'APPROVED' ? 'border-green-500 bg-green-500/5' :
                app.status === 'REJECTED' ? 'border-red-500 bg-red-500/5' :
                'border-yellow-500 bg-yellow-500/5'
              }`}>
                <div className="flex items-center justify-between">
                   <div>
                     <span className="text-xs uppercase font-bold text-gray-500">Статус заяви</span>
                     <div className="text-xl font-bold mt-1">
                       {app.status === 'APPROVED' ? '✅ Схвалено' :
                        app.status === 'REJECTED' ? '❌ Відхилено' :
                        '⏳ На розгляді'}
                     </div>
                   </div>
                   {app.adminNote && (
                     <div className="text-right">
                        <span className="text-xs uppercase font-bold text-gray-500">Коментар адміністратора</span>
                        <p className="text-sm text-gray-300 mt-1 italic">"{app.adminNote}"</p>
                     </div>
                   )}
                </div>
              </div>
            )}

            {/* Template Section */}
            <div className="card p-6 flex flex-col sm:flex-row items-center justify-between bg-indigo-600/10 border-indigo-500/30 gap-4">
              <div className="text-center sm:text-left">
                <h3 className="font-bold text-gray-100">Бланк заяви {appType === 'EVICTION' ? 'на виселення' : 'на поселення'}</h3>
                <p className="text-sm text-gray-400">Завантажте, заповніть та відскануйте</p>
              </div>
              <div className="flex gap-3">
                {appType === 'SETTLEMENT' ? (
                  <>
                    <a href="/assets/request.docx" download className="btn-secondary bg-gray-800 text-gray-200 border border-gray-700 hover:bg-gray-700">
                      📥 Word (DOCX)
                    </a>
                    <a href="/assets/request.pdf" download className="btn-primary">
                      📥 PDF
                    </a>
                  </>
                ) : (
                  <>
                    <a href="/documents/eviction.docx" download className="btn-secondary bg-gray-800 text-gray-200 border border-gray-700 hover:bg-gray-700">
                      📥 Word (DOCX)
                    </a>
                    <a href="/documents/eviction.pdf" download className="btn-primary">
                      📥 PDF
                    </a>
                  </>
                )}
              </div>
            </div>

            {/* Instructions */}
            <div className="bg-gray-900/50 rounded-2xl p-6 border border-gray-800">
               <h3 className="font-bold text-gray-200 mb-4 flex items-center gap-2">
                 <span>ℹ️</span> Інструкція з подачі документів
               </h3>
               <ul className="space-y-3 text-sm text-gray-400">
                  <li className="flex gap-3">
                    <span className="text-indigo-400 font-bold">1.</span>
                    <span>Завантажте бланк заяви, заповніть його, відскануйте та <strong>підпишіть за допомогою ЕЦП</strong> (наприклад, через Дія.Підпис). У вас з'явиться файл у форматі <code className="bg-gray-800 px-1 rounded text-green-300">.p7s</code>.</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="text-indigo-400 font-bold">2.</span>
                    <span>Називайте інші файли латиницею: <code className="bg-gray-800 px-1 rounded text-indigo-300">passport.jpg</code>, <code className="bg-gray-800 px-1 rounded text-indigo-300">id_code.pdf</code> і т.д. Дозволені формати: <code className="bg-gray-800 px-1 rounded">JPG</code>, <code className="bg-gray-800 px-1 rounded">PNG</code> або <code className="bg-gray-800 px-1 rounded">PDF</code>.</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="text-indigo-400 font-bold">3.</span>
                    <span>Переконайтеся, що всі обов'язкові поля заповнені, а фото чітке. Без підписаної заяви (формат .p7s) розгляд неможливий.</span>
                  </li>
               </ul>
            </div>

            {/* Upload Form */}
            <div className="card p-8 space-y-8">
               <h3 className="text-lg font-bold text-gray-100 border-b border-gray-800 pb-4">Завантаження документів</h3>
               
               <DocumentGrid app={app} appType={appType} onUpdate={() => {
                  apiFetch<Application>(`api/applications/my?type=${appType}`).then(setApp);
               }} />

               <div className="pt-4 flex justify-end">
                  <button 
                    onClick={async () => {
                       toast.success('Документи збережено та відправлено на перевірку!');
                    }}
                    className="btn-primary px-10"
                    disabled={
                      appType === 'SETTLEMENT' 
                        ? (!app?.applicationDocUrl || !app?.passportUrl || !app?.idCodeUrl || !app?.photo3x4Url || !app?.medicalCertUrl)
                        : (!app?.applicationDocUrl)
                    }
                  >
                    Надіслати на розгляд
                  </button>
               </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function DocumentGrid({ app, appType, onUpdate }: { app: any, appType: 'SETTLEMENT' | 'EVICTION', onUpdate: () => void }) {
  let docs = [
    { key: 'applicationDocUrl', label: 'Підписана заява (.p7s)', required: true, icon: '✍️', accept: '.p7s' },
    { key: 'passportUrl', label: 'Копія паспорта', required: true, icon: '🪪', accept: '.jpg,.png,.pdf' },
    { key: 'idCodeUrl', label: 'Ідентифікаційний код', required: true, icon: '📄', accept: '.jpg,.png,.pdf' },
    { key: 'photo3x4Url', label: 'Фото 3х4', required: true, icon: '📸', accept: '.jpg,.png' },
    { key: 'medicalCertUrl', label: 'Медична довідка', required: true, icon: '🏥', accept: '.jpg,.png,.pdf' },
    { key: 'benefitCertUrl', label: 'Пільгові документи', required: false, icon: '🌟', accept: '.jpg,.png,.pdf' },
  ];

  if (appType === 'EVICTION') {
    docs = [
      { key: 'applicationDocUrl', label: 'Підписана заява на виселення (.p7s)', required: true, icon: '✍️', accept: '.p7s' }
    ];
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
       {docs.map((doc) => (
         <div key={doc.key} className="flex flex-col gap-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-sm font-medium text-gray-300 flex items-center gap-2">
                <span>{doc.icon}</span> {doc.label}
                {doc.required && <span className="text-red-500">*</span>}
              </span>
              {app?.[doc.key] && (
                <button
                  onClick={async () => {
                    const { openDocument } = await import('@/lib/documents');
                    await openDocument(app[doc.key]);
                  }}
                  className="text-xs text-indigo-400 hover:underline cursor-pointer"
                >
                  Переглянути
                </button>
              )}
            </div>
            <FileUploader 
              field={doc.key} 
              isUploaded={!!app?.[doc.key]} 
              onComplete={onUpdate}
              appId={app?.id}
              accept={doc.accept}
              appType={appType}
            />
         </div>
       ))}
    </div>
  );
}

function FileUploader({ field, isUploaded, onComplete, appId, accept, appType }: any) {
  const [loading, setLoading] = useState(false);
  const [localUploaded, setLocalUploaded] = useState(isUploaded);

  // Sync local state with prop when app data reloads
  useEffect(() => {
    setLocalUploaded(isUploaded);
  }, [isUploaded]);

  async function handleUpload(e: any) {
    const file = e.target.files[0];
    if (!file) return;

    // Basic client-side validation
    if (accept) {
       const ext = '.' + file.name.split('.').pop().toLowerCase();
       const allowedExts = accept.split(',').map((s: string) => s.trim().toLowerCase());
       if (!allowedExts.includes(ext)) {
          toast.error(`Недопустимий формат файлу. Дозволено: ${accept}`);
          e.target.value = '';
          return;
       }
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const res = await apiFetch<{ url: string }>('api/upload/application-document', {
        method: 'POST',
        body: formData,
      });

      // Update the application record immediately
      await apiFetch('api/applications/submit', {
        method: 'POST',
        body: { [field]: res.url, type: appType }
      });

      setLocalUploaded(true);
      onComplete(); // This will refresh the background state
    } catch (e) {
      console.error(e);
      toast.error('Помилка завантаження');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={`relative border-2 border-dashed rounded-xl p-4 flex items-center justify-center transition-colors ${
      localUploaded ? 'border-green-500/50 bg-green-500/5' : 'border-gray-800 hover:border-indigo-500/50 hover:bg-indigo-500/5'
    }`}>
      {loading ? (
        <div className="flex items-center gap-2">
           <span className="h-4 w-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
           <span className="text-xs text-gray-400 italic">Завантаження...</span>
        </div>
      ) : (
        <label className="cursor-pointer w-full text-center py-2">
          <input type="file" className="hidden" accept={accept} onChange={handleUpload} />
          <span className="text-sm font-medium">
            {localUploaded ? (
               <span className="text-green-400">✅ Завантажено</span>
            ) : (
               <span className="text-gray-400">📁 Натисніть для вибору</span>
            )}
          </span>
        </label>
      )}
    </div>
  );
}
