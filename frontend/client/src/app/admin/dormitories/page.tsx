'use client';

import { useState, useEffect, useRef } from 'react';
import { apiFetch } from '@/lib/api';
import toast from 'react-hot-toast';

interface Dormitory {
  id: string;
  name: string;
  address: string;
  description: string | null;
  type: string | null;
  totalFloors: number;
  roomsPerBlock?: number | null;
  blocksPerFloor?: number | null;
  hasElevator?: boolean;
  hasDisabledAmenities?: boolean;
  photoUrl: string | null;
  phone: string | null;
  email: string | null;
  _count?: {
    floors: number;
  };
  planDocumentUrl: string | null;
  planPhotos: string[];
  hasShelter: boolean;
  shelterLocation: string | null;
  shelterMapUrl: string | null;
  hasFirstAidStation: boolean;
  firstAidStationLocation: string | null;
  floors?: any[];
  summerPriceIncrease: number;
}

export default function AdminDormitoriesPage() {
  const [dormitories, setDormitories] = useState<Dormitory[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDorm, setEditingDorm] = useState<Dormitory | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const planInputRef = useRef<HTMLInputElement>(null);
  const planPhotosInputRef = useRef<HTMLInputElement>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingPlan, setUploadingPlan] = useState(false);
  const [uploadingPlanPhotos, setUploadingPlanPhotos] = useState(false);

  // Floor Management
  const [isFloorModalOpen, setIsFloorModalOpen] = useState(false);
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [activeDormFloors, setActiveDormFloors] = useState<any[]>([]);
  const [activeDormId, setActiveDormId] = useState<string>('');
  const [activeDorm, setActiveDorm] = useState<Dormitory | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    address: '',
    description: '',
    type: 'коридорний', // default type
    totalFloors: 5,
    roomsPerBlock: '',
    blocksPerFloor: '',
    hasElevator: false,
    hasDisabledAmenities: false,
    photoUrl: '',
    planDocumentUrl: '',
    planPhotos: [] as string[],
    hasShelter: false,
    shelterLocation: '',
    shelterMapUrl: '',
    hasFirstAidStation: false,
    firstAidStationLocation: '',
    phone: '',
    email: '',
    summerPriceIncrease: 0,
  });

  useEffect(() => {
    loadDorms();
  }, []);

  async function loadDorms() {
    setLoading(true);
    try {
      const res = await apiFetch<Dormitory[]>('api/dormitories');
      setDormitories(res);
    } catch (e) {
      toast.error('Помилка завантаження гуртожитків');
    } finally {
      setLoading(false);
    }
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiFetch<{ url: string }>('api/upload/dormitory-image', {
        method: 'POST',
        body: fd,
      });
      setFormData(prev => ({ ...prev, photoUrl: res.url }));
      toast.success('Фото завантажено');
    } catch (err: any) {
      toast.error(err.message || 'Помилка завантаження фото');
      console.error(err);
    } finally {
      setUploadingImage(false);
    }
  }

  async function handlePlanChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingPlan(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      // Reusing dormitory-image endpoint for plan document for simplicity, it handles files
      const res = await apiFetch<{ url: string }>('api/upload/dormitory-image', {
        method: 'POST',
        body: fd,
      });
      setFormData(prev => ({ ...prev, planDocumentUrl: res.url }));
      toast.success('План завантажено');
    } catch (err: any) {
      toast.error('Помилка завантаження плану');
      console.error(err);
    } finally {
      setUploadingPlan(false);
    }
  }

  async function handlePlanPhotosChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploadingPlanPhotos(true);
    try {
      const uploadedUrls: string[] = [...formData.planPhotos];
      for (let i = 0; i < files.length; i++) {
        const fd = new FormData();
        fd.append('file', files[i]);
        const res = await apiFetch<{ url: string }>('api/upload/dormitory-image', {
          method: 'POST',
          body: fd,
        });
        uploadedUrls.push(res.url);
      }
      setFormData(prev => ({ ...prev, planPhotos: uploadedUrls }));
      toast.success(`${files.length} фото плану завантажено`);
    } catch (err: any) {
      toast.error('Помилка завантаження фото плану');
      console.error(err);
    } finally {
      setUploadingPlanPhotos(false);
    }
  }

  function removePlanPhoto(url: string) {
    setFormData(prev => ({
      ...prev,
      planPhotos: prev.planPhotos.filter(p => p !== url)
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (editingDorm) {
        await apiFetch(`api/dormitories/${editingDorm.id}`, {
          method: 'PATCH',
          body: formData,
        });
        toast.success('Гуртожиток оновлено');
      } else {
        await apiFetch('api/dormitories', {
          method: 'POST',
          body: formData,
        });
        toast.success('Гуртожиток додано');
      }
      setIsModalOpen(false);
      loadDorms();
    } catch (e) {
      toast.error('Помилка збереження');
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Видалити цей гуртожиток? Усі пов’язані дані (поверхи, кімнати) можуть бути видалені!')) return;
    try {
      await apiFetch(`api/dormitories/${id}`, { method: 'DELETE' });
      toast.success('Гуртожиток видалено');
      loadDorms();
    } catch (e) {
      toast.error('Помилка видалення');
    }
  }

  function openEdit(dorm: Dormitory) {
    setEditingDorm(dorm);
    setFormData({
      name: dorm.name,
      address: dorm.address,
      description: dorm.description || '',
      type: dorm.type || 'коридорний',
      totalFloors: dorm.totalFloors,
      roomsPerBlock: dorm.roomsPerBlock?.toString() || '',
      blocksPerFloor: dorm.blocksPerFloor?.toString() || '',
      hasElevator: dorm.hasElevator || false,
      hasDisabledAmenities: dorm.hasDisabledAmenities || false,
      photoUrl: dorm.photoUrl || '',
      planDocumentUrl: dorm.planDocumentUrl || '',
      planPhotos: dorm.planPhotos || [],
      hasShelter: dorm.hasShelter || false,
      shelterLocation: dorm.shelterLocation || '',
      shelterMapUrl: dorm.shelterMapUrl || '',
      hasFirstAidStation: dorm.hasFirstAidStation || false,
      firstAidStationLocation: dorm.firstAidStationLocation || '',
      phone: dorm.phone || '',
      email: dorm.email || '',
      summerPriceIncrease: dorm.summerPriceIncrease || 0,
    });
    setIsModalOpen(true);
  }

  async function openFloors(dormId: string) {
    setActiveDormId(dormId);
    setIsFloorModalOpen(true);
    try {
      const dormData = await apiFetch<any>(`api/dormitories/${dormId}`);
      setActiveDorm({
        ...dormData,
        totalFloors: dormData.floors?.length ?? dormData.totalFloors,
      });
      if (dormData.floors) {
        const sorted = [...dormData.floors].sort(
          (a: { number: number }, b: { number: number }) => a.number - b.number,
        );
        setActiveDormFloors(sorted);
      } else {
        setActiveDormFloors([]);
      }
    } catch (e) {
      toast.error('Помилка завантаження поверхів');
    }
  }

  function openPlans(dorm: Dormitory) {
    setActiveDormId(dorm.id);
    setActiveDorm(dorm);
    setFormData({
      ...formData,
      planDocumentUrl: dorm.planDocumentUrl || '',
      planPhotos: dorm.planPhotos || [],
    });
    setIsPlanModalOpen(true);
  }

  async function syncFloors(targetCount?: number) {
    if (!activeDormId) return;
    try {
      const dorm = dormitories.find(d => d.id === activeDormId);
      if (!dorm && !targetCount) return;
      
      const count = targetCount || dorm?.totalFloors || 5;
      
      await apiFetch(`api/dormitories/${activeDormId}`, {
        method: 'PATCH',
        body: { totalFloors: Number(count) },
      });
      
      // Explicitly wait for backend processing
      await new Promise(r => setTimeout(r, 500));
      
      toast.success(`Синхронізовано до ${count} поверхів`);
      
      await loadDorms();
      await openFloors(activeDormId);
    } catch (e: any) {
      console.error('Sync error:', e);
      toast.error('Помилка синхронізації: ' + (e?.message || 'Невідома помилка'));
    }
  }

  async function handleFloorSave(floorId: string, updatedData: any) {
    try {
      await apiFetch(`api/dormitories/floors/${floorId}`, {
        method: 'PATCH',
        body: updatedData,
      });
      toast.success('Поверх збережено');
      // Update local state
      setActiveDormFloors(prev => prev.map(f => f.id === floorId ? { ...f, ...updatedData } : f));
    } catch (e) {
      toast.error('Помилка збереження поверху');
    }
  }

  function openAdd() {
    setEditingDorm(null);
    setFormData({
      name: '',
      address: '',
      description: '',
      type: 'коридорний',
      totalFloors: 5,
      roomsPerBlock: '',
      blocksPerFloor: '',
      hasElevator: false,
      hasDisabledAmenities: false,
      photoUrl: '',
      planDocumentUrl: '',
      planPhotos: [],
      hasShelter: false,
      shelterLocation: '',
      shelterMapUrl: '',
      hasFirstAidStation: false,
      firstAidStationLocation: '',
      phone: '',
      email: '',
      summerPriceIncrease: 0,
    });
    setIsModalOpen(true);
  }

  return (
    <div className="min-h-screen bg-gray-950 p-8">
      <div className="max-w-7xl mx-auto space-y-6 animate-fade-in">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold gradient-text">Гуртожитки</h1>
            <p className="text-gray-400">Управління корпусами гуртожитків</p>
          </div>
          <div className="flex gap-4">
            <a href="/dashboard" className="btn-ghost">← Панель керування</a>
            <button onClick={openAdd} className="btn-primary">+ Додати гуртожиток</button>
          </div>
        </div>

        {/* List of dormitories */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {loading ? (
            <div className="col-span-3 text-center py-20 text-gray-500">Завантаження...</div>
          ) : dormitories.length === 0 ? (
            <div className="col-span-3 text-center py-20 text-gray-500 card">Немає доданих гуртожитків</div>
          ) : (
            dormitories.map(dorm => (
              <div key={dorm.id} className="card overflow-hidden group flex flex-col">
                <div className="h-48 bg-gray-800 relative">
                  {dorm.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={dorm.photoUrl} alt={dorm.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-4xl">🏢</div>
                  )}
                  <div className="absolute top-2 right-2 flex gap-2">
                    <button onClick={() => openEdit(dorm)} className="p-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-white shadow-lg transition-all transform hover:scale-110" title="Редагувати">
                      ✏️
                    </button>
                    <button onClick={() => handleDelete(dorm.id)} className="p-2 bg-red-600 hover:bg-red-500 rounded-lg text-white shadow-lg transition-all transform hover:scale-110" title="Видалити">
                      🗑️
                    </button>
                  </div>
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-bold text-xl text-white">{dorm.name}</h3>
                    {dorm.hasShelter && <span className="text-xl" title="Є укриття">🛡️</span>}
                  </div>
                  <p className="text-sm text-gray-400 mb-2">{dorm.address}</p>
                  
                  <div className="flex gap-2 flex-wrap mb-3">
                    <span className="badge badge-indigo">Тип: {dorm.type || 'не вказано'}</span>
                    <span className="badge badge-gray">{dorm.totalFloors} поверхів</span>
                    {dorm.summerPriceIncrease > 0 && (
                      <span className="badge badge-yellow">☀️ Націнка влітку: +{dorm.summerPriceIncrease} ₴</span>
                    )}
                  </div>
                  
                  <div className="flex gap-2 flex-wrap mb-4">
                    {dorm.hasElevator && <span className="badge badge-blue">Є ліфт</span>}
                    {dorm.hasDisabledAmenities && <span className="badge badge-green">Інклюзивний</span>}
                    {dorm.hasFirstAidStation && <span className="badge badge-red">🏥 Медпункт</span>}
                  </div>

                  <p className="text-sm text-gray-400 mb-4 line-clamp-2">{dorm.description || 'Немає опису'}</p>
                  
                  <div className="space-y-1 text-[10px] text-gray-500 mb-4">
                    {dorm.phone && <div>📞 {dorm.phone}</div>}
                    {dorm.email && <div>📧 {dorm.email}</div>}
                  </div>

                  <div className="mt-auto pt-4 border-t border-gray-800 grid grid-cols-2 gap-2">
                    <button 
                      onClick={() => openFloors(dorm.id)} 
                      className="py-2 bg-gray-900 hover:bg-indigo-600/20 text-indigo-400 hover:text-indigo-300 rounded-xl text-[10px] font-bold transition-all border border-indigo-500/20 flex items-center justify-center gap-1"
                    >
                      🏢 Поверхи
                    </button>
                    <button 
                      onClick={() => openPlans(dorm)} 
                      className="py-2 bg-gray-900 hover:bg-amber-600/20 text-amber-400 hover:text-amber-300 rounded-xl text-[10px] font-bold transition-all border border-amber-500/20 flex items-center justify-center gap-1"
                    >
                      🗺️ Плани
                    </button>
                    <button 
                      onClick={() => openEdit(dorm)} 
                      className="py-2 bg-gray-900 hover:bg-emerald-600/20 text-emerald-400 hover:text-emerald-300 rounded-xl text-[10px] font-bold transition-all border border-emerald-500/20 flex items-center justify-center gap-1"
                    >
                      ✏️ Опис
                    </button>
                    <button 
                      onClick={() => handleDelete(dorm.id)} 
                      className="py-2 bg-gray-900 hover:bg-red-600/20 text-red-400 hover:text-red-300 rounded-xl text-[10px] font-bold transition-all border border-red-500/20 flex items-center justify-center gap-1"
                    >
                      🗑️ Видалити
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="card w-full max-w-2xl p-6 space-y-6 shadow-2xl overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between border-b border-gray-800 pb-4">
              <h2 className="text-2xl font-bold">{editingDorm ? 'Редагувати гуртожиток' : 'Додати гуртожиток'}</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-500 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              
              {/* Photo & Plan Upload */}
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col items-center justify-center border-2 border-dashed border-gray-700 rounded-xl p-4 bg-gray-900/50">
                  <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" className="hidden" />
                  {formData.photoUrl ? (
                    <div className="relative group rounded-lg overflow-hidden w-full h-32 cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={formData.photoUrl} alt="Dorm" className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-black/40">
                        <span className="btn-primary text-sm">Змінити фото</span>
                      </div>
                    </div>
                  ) : (
                    <button type="button" onClick={() => fileInputRef.current?.click()} className="btn-secondary text-sm w-full h-32 flex flex-col items-center justify-center gap-2" disabled={uploadingImage}>
                      <span className="text-2xl">📷</span>
                      <span>{uploadingImage ? 'Завантаження...' : 'Завантажити головне фото'}</span>
                    </button>
                  )}
                </div>
                
                <div className="flex flex-col items-center justify-center border-2 border-dashed border-gray-700 rounded-xl p-4 bg-gray-900/50">
                  <input type="file" ref={planInputRef} onChange={handlePlanChange} accept=".pdf,image/*" className="hidden" />
                  {formData.planDocumentUrl ? (
                    <div className="relative group rounded-lg overflow-hidden w-full h-32 cursor-pointer" onClick={() => planInputRef.current?.click()}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {formData.planDocumentUrl.endsWith('.pdf') ? (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-gray-800 opacity-80 group-hover:opacity-100 transition-opacity">
                          <span className="text-3xl mb-1">📄</span>
                          <span className="text-xs text-center px-2 truncate w-full">План PDF</span>
                        </div>
                      ) : (
                        <img src={formData.planDocumentUrl} alt="Plan" className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
                      )}
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-black/40">
                        <span className="btn-primary text-sm">Змінити основний план</span>
                      </div>
                    </div>
                  ) : (
                    <button type="button" onClick={() => planInputRef.current?.click()} className="btn-secondary text-sm w-full h-32 flex flex-col items-center justify-center gap-2" disabled={uploadingPlan}>
                      <span className="text-2xl">🗺️</span>
                      <span>{uploadingPlan ? 'Завантаження...' : 'Завантажити основний план'}</span>
                    </button>
                  )}
                  <p className="text-[10px] text-gray-500 mt-1">PDF або зображення</p>
                </div>
              </div>

              {/* Safety & Medical Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 border border-indigo-500/20 bg-indigo-500/5 rounded-2xl">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <input 
                      type="checkbox" 
                      id="hasShelter"
                      checked={formData.hasShelter} 
                      onChange={e => setFormData({...formData, hasShelter: e.target.checked})} 
                      className="w-5 h-5 rounded bg-gray-900 border-gray-700 text-indigo-500 focus:ring-indigo-500" 
                    />
                    <label htmlFor="hasShelter" className="text-sm font-bold text-indigo-400 flex items-center gap-2">🛡️ Наявність укриття</label>
                  </div>
                  {formData.hasShelter && (
                    <>
                      <input 
                        type="text" 
                        className="input text-sm" 
                        value={formData.shelterLocation || ''} 
                        onChange={e => setFormData({...formData, shelterLocation: e.target.value})} 
                        placeholder="Де знаходиться укриття?" 
                      />
                      <input 
                        type="text" 
                        className="input text-sm mt-2" 
                        value={formData.shelterMapUrl || ''} 
                        onChange={e => setFormData({...formData, shelterMapUrl: e.target.value})} 
                        placeholder="Посилання на Google Maps сховища" 
                      />
                    </>
                  )}
                </div>
                
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <input 
                      type="checkbox" 
                      id="hasFirstAidStation"
                      checked={formData.hasFirstAidStation} 
                      onChange={e => setFormData({...formData, hasFirstAidStation: e.target.checked})} 
                      className="w-5 h-5 rounded bg-gray-900 border-gray-700 text-red-500 focus:ring-red-500" 
                    />
                    <label htmlFor="hasFirstAidStation" className="text-sm font-bold text-red-400 flex items-center gap-2">🏥 Наявність медпункту</label>
                  </div>
                  {formData.hasFirstAidStation && (
                    <input 
                      type="text" 
                      className="input text-sm" 
                      value={formData.firstAidStationLocation} 
                      onChange={e => setFormData({...formData, firstAidStationLocation: e.target.value})} 
                      placeholder="Де знаходиться медпункт?" 
                    />
                  )}
                </div>
              </div>

              {/* Multiple Plan Photos */}
              <div className="space-y-3">
                <label className="label">Фотографії плану гуртожитку</label>
                <div className="grid grid-cols-3 md:grid-cols-4 gap-4">
                  {formData.planPhotos.map((url, idx) => (
                    <div key={idx} className="relative group aspect-square rounded-xl overflow-hidden border border-gray-800 bg-gray-900">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt={`Plan ${idx}`} className="w-full h-full object-cover" />
                      <button 
                        type="button" 
                        onClick={() => removePlanPhoto(url)}
                        className="absolute top-1 right-1 p-1 bg-red-500/80 hover:bg-red-600 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  <button 
                    type="button" 
                    onClick={() => planPhotosInputRef.current?.click()}
                    className="aspect-square rounded-xl border-2 border-dashed border-gray-700 flex flex-col items-center justify-center gap-2 hover:bg-gray-800/50 transition-colors"
                    disabled={uploadingPlanPhotos}
                  >
                    <span className="text-2xl">{uploadingPlanPhotos ? '⌛' : '➕'}</span>
                    <span className="text-[10px] text-gray-500">{uploadingPlanPhotos ? 'Завантаження...' : 'Додати фото'}</span>
                  </button>
                </div>
                <input 
                  type="file" 
                  ref={planPhotosInputRef} 
                  onChange={handlePlanPhotosChange} 
                  accept="image/*" 
                  multiple 
                  className="hidden" 
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="label">Назва гуртожитку</label>
                  <input required type="text" className="input" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="Гуртожиток №1" />
                </div>
                <div>
                  <label className="label">Кількість поверхів</label>
                  <input required type="number" className="input" min="1" value={formData.totalFloors} onChange={e => setFormData({...formData, totalFloors: parseInt(e.target.value)})} />
                </div>
                <div>
                  <label className="label">Літнє підвищення (грн)</label>
                  <input required type="number" className="input" min="0" value={formData.summerPriceIncrease} onChange={e => setFormData({...formData, summerPriceIncrease: parseFloat(e.target.value) || 0})} placeholder="Наприклад: 200" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Адреса</label>
                  <input required type="text" className="input" value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})} placeholder="вул. Студентська, 1" />
                </div>
                <div>
                  <label className="label">Тип гуртожитку</label>
                  <select className="input" value={formData.type} onChange={e => setFormData({...formData, type: e.target.value})}>
                    <option value="коридорний">Коридорний</option>
                    <option value="блочний">Блочний</option>
                    <option value="готельний">Готельний</option>
                    <option value="квартирний">Квартирний</option>
                    <option value="інший">Інший</option>
                  </select>
                </div>
              </div>

              {formData.type === 'блочний' && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="label">Блоків на поверх</label>
                    <input type="number" className="input" min="1" value={formData.blocksPerFloor} onChange={e => setFormData({...formData, blocksPerFloor: e.target.value})} placeholder="Наприклад, 4" />
                  </div>
                  <div>
                    <label className="label">Кімнат в блоці</label>
                    <input type="number" className="input" min="1" value={formData.roomsPerBlock} onChange={e => setFormData({...formData, roomsPerBlock: e.target.value})} placeholder="Наприклад, 2" />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <label className="flex items-center gap-2 cursor-pointer p-4 border border-gray-800 rounded-xl hover:bg-gray-800/50">
                  <input type="checkbox" checked={formData.hasElevator} onChange={e => setFormData({...formData, hasElevator: e.target.checked})} className="rounded bg-gray-900 border-gray-700 text-indigo-500 focus:ring-indigo-500" />
                  <span className="text-sm font-medium">Будівля має ліфт</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer p-4 border border-gray-800 rounded-xl hover:bg-gray-800/50">
                  <input type="checkbox" checked={formData.hasDisabledAmenities} onChange={e => setFormData({...formData, hasDisabledAmenities: e.target.checked})} className="rounded bg-gray-900 border-gray-700 text-indigo-500 focus:ring-indigo-500" />
                  <span className="text-sm font-medium">Інклюзивні зручності</span>
                </label>
              </div>

              <div>
                <label className="label">Опис</label>
                <textarea className="input" rows={3} value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} placeholder="Додаткова інформація..." />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">Телефон</label>
                  <input type="text" className="input" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} placeholder="+380..." />
                </div>
                <div>
                  <label className="label">Email</label>
                  <input type="email" className="input" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} placeholder="dorm@example.com" />
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn-secondary flex-1">Скасувати</button>
                <button type="submit" className="btn-primary flex-1">Зберегти</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Floor Management Modal */}
      {isFloorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="card w-full max-w-4xl p-6 space-y-6 shadow-2xl overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between border-b border-gray-800 pb-4">
              <div className="flex items-center gap-4">
                <h2 className="text-2xl font-bold">Поверхи</h2>
                <span className="badge badge-indigo">{activeDorm?.name}</span>
              </div>
              <button onClick={() => setIsFloorModalOpen(false)} className="text-gray-500 hover:text-white text-xl">✕</button>
            </div>
            
            <div className="bg-indigo-500/10 border border-indigo-500/30 p-4 rounded-xl flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <label className="text-sm font-bold text-indigo-300">Цільова кількість поверхів:</label>
                <input 
                  type="number" 
                  min="1" 
                  className="input w-20 py-1" 
                  value={activeDorm?.totalFloors || 0} 
                  onChange={(e) => {
                    const val = parseInt(e.target.value) || 1;
                    setActiveDorm(prev => prev ? {...prev, totalFloors: val} : null);
                  }}
                />
              </div>
              <button 
                onClick={() => syncFloors(activeDorm?.totalFloors)} 
                className="btn-primary py-2 px-6 text-xs flex items-center gap-2"
              >
                🔄 Оновити та синхронізувати
              </button>
            </div>
            
            <div className="space-y-4">
              {activeDormFloors.map(floor => (
                <div key={floor.id} className="p-4 border border-gray-800 rounded-xl bg-gray-900/30">
                  <h3 className="font-bold text-lg mb-3">Поверх {floor.number}</h3>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">Службові кімнати</label>
                      <input type="number" min="0" className="input py-1 px-2 text-sm" value={floor.staffRoomsCount} onChange={(e) => setActiveDormFloors(prev => prev.map(f => f.id === floor.id ? { ...f, staffRoomsCount: parseInt(e.target.value) || 0 } : f))} />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">Санвузли</label>
                      <input type="number" min="0" className="input py-1 px-2 text-sm" value={floor.restroomsCount} onChange={(e) => setActiveDormFloors(prev => prev.map(f => f.id === floor.id ? { ...f, restroomsCount: parseInt(e.target.value) || 0 } : f))} />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">Душові</label>
                      <input type="number" min="0" className="input py-1 px-2 text-sm" value={floor.showersCount} onChange={(e) => setActiveDormFloors(prev => prev.map(f => f.id === floor.id ? { ...f, showersCount: parseInt(e.target.value) || 0 } : f))} />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">Кухні</label>
                      <input type="number" min="0" className="input py-1 px-2 text-sm" value={floor.kitchensCount} onChange={(e) => setActiveDormFloors(prev => prev.map(f => f.id === floor.id ? { ...f, kitchensCount: parseInt(e.target.value) || 0 } : f))} />
                    </div>
                    <div className="flex items-end">
                      <button onClick={() => handleFloorSave(floor.id, floor)} className="btn-primary w-full py-1.5 text-sm shadow-lg shadow-indigo-500/20">Зберегти зміни</button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">🧯 Розташування вогнегасника</label>
                      <input type="text" className="input py-1 px-2 text-sm border-orange-500/30 focus:border-orange-500" value={floor.fireExtinguisherLocation || ''} onChange={(e) => setActiveDormFloors(prev => prev.map(f => f.id === floor.id ? { ...f, fireExtinguisherLocation: e.target.value } : f))} placeholder="Де саме на поверсі?" />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">ℹ️ Інші приміщення (інформація)</label>
                      <input type="text" className="input py-1 px-2 text-sm" value={floor.otherRoomsInfo || ''} onChange={(e) => setActiveDormFloors(prev => prev.map(f => f.id === floor.id ? { ...f, otherRoomsInfo: e.target.value } : f))} placeholder="Наприклад: комора, пральня..." />
                    </div>
                  </div>

                  {/* Block sync section — only for block-type dormitories */}
                  {activeDorm?.type === 'блочний' && (
                    <div className="mt-4 pt-4 border-t border-gray-700/50">
                      <div className="flex flex-col md:flex-row items-start md:items-end gap-3">
                        <div>
                          <label className="text-xs text-purple-400 block mb-1">🧱 Блоків на поверсі</label>
                          <input
                            type="number"
                            min="1"
                            className="input py-1 px-2 text-sm w-24 border-purple-500/30 focus:border-purple-500"
                            value={floor.blocksCount ?? ''}
                            onChange={(e) => setActiveDormFloors(prev => prev.map(f => f.id === floor.id ? { ...f, blocksCount: parseInt(e.target.value) || 0 } : f))}
                            placeholder="4"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-purple-400 block mb-1">🚪 Кімнат у блоці</label>
                          <input
                            type="number"
                            min="1"
                            className="input py-1 px-2 text-sm w-24 border-purple-500/30 focus:border-purple-500"
                            value={floor.roomsPerBlock ?? ''}
                            onChange={(e) => setActiveDormFloors(prev => prev.map(f => f.id === floor.id ? { ...f, roomsPerBlock: parseInt(e.target.value) || 0 } : f))}
                            placeholder="2"
                          />
                        </div>
                        <button
                          onClick={async () => {
                            try {
                              await apiFetch(`api/admin/dormitories/floors/${floor.id}/sync-blocks`, {
                                method: 'PATCH',
                                body: {
                                  blocksCount: Number(floor.blocksCount) || 0,
                                  roomsPerBlock: Number(floor.roomsPerBlock) || 0,
                                },
                              });
                              toast.success(`Блоки поверху ${floor.number} синхронізовано`);
                              await openFloors(activeDormId);
                            } catch (err: any) {
                              toast.error(err?.message || 'Помилка синхронізації блоків');
                            }
                          }}
                          className="py-1.5 px-4 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-sm font-bold transition-all flex items-center gap-2 shadow-lg shadow-purple-500/20"
                        >
                          🔄 Синхронізувати блоки
                        </button>
                      </div>

                      {/* Display synced blocks with rooms */}
                      {floor.blocks && floor.blocks.length > 0 && (
                        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                          {floor.blocks
                            .sort((a: any, b: any) => a.number - b.number)
                            .map((block: any) => (
                            <div key={block.id} className="p-3 rounded-lg border border-purple-500/20 bg-purple-500/5">
                              <div className="flex items-center gap-2 mb-2">
                                <span className="text-sm font-bold text-purple-300">🧱 Блок {block.number}</span>
                                <span className="text-xs text-gray-500">🛁</span>
                                <span className="text-[10px] text-gray-500 ml-auto">{block.rooms?.length || 0} кімнат</span>
                              </div>
                              {block.rooms && block.rooms.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5">
                                  {block.rooms.map((room: any) => (
                                    <span key={room.id} className="px-2 py-0.5 rounded bg-gray-800 text-xs text-gray-300 border border-gray-700">
                                      {room.number}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-[10px] text-gray-600">Кімнати не призначені</span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {activeDormFloors.length > 0 &&
                activeDorm &&
                activeDormFloors.length !== activeDorm.totalFloors && (
                  <div className="text-center py-2 text-amber-400 text-xs">
                    Увага: у базі {activeDormFloors.length} поверх(ів), очікується{' '}
                    {activeDorm.totalFloors}. Натисніть «Оновити та синхронізувати».
                  </div>
                )}
              {activeDormFloors.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  Поверхи ще не згенеровані. Вкажіть кількість і натисніть синхронізацію.
                </div>
              )}
            </div>
            
            <div className="pt-4 border-t border-gray-800 text-right">
              <button onClick={() => setIsFloorModalOpen(false)} className="btn-secondary">Закрити</button>
            </div>
          </div>
        </div>
      )}

      {/* Manage Plans Modal */}
      {isPlanModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="card w-full max-w-2xl p-6 space-y-6 shadow-2xl overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between border-b border-gray-800 pb-4">
              <h2 className="text-2xl font-bold flex items-center gap-2">🗺️ Плани: <span className="text-amber-400">{activeDorm?.name}</span></h2>
              <button onClick={() => setIsPlanModalOpen(false)} className="text-gray-500 hover:text-white">✕</button>
            </div>

            <div className="space-y-6">
              <div className="bg-gray-900/50 p-4 rounded-xl border border-gray-800">
                <label className="label mb-2">Основний документ плану (PDF або фото)</label>
                <div className="flex items-center gap-4">
                  <input type="file" ref={planInputRef} onChange={handlePlanChange} accept=".pdf,image/*" className="hidden" />
                  {formData.planDocumentUrl ? (
                    <div className="flex-1 flex items-center gap-3 p-3 bg-gray-800 rounded-lg">
                      <span className="text-2xl">{formData.planDocumentUrl.endsWith('.pdf') ? '📄' : '🖼️'}</span>
                      <span className="text-xs truncate flex-1">Документ завантажено</span>
                      <button onClick={() => planInputRef.current?.click()} className="text-xs text-indigo-400 hover:underline">Змінити</button>
                    </div>
                  ) : (
                    <button onClick={() => planInputRef.current?.click()} className="btn-secondary w-full py-4 border-2 border-dashed border-gray-700" disabled={uploadingPlan}>
                      {uploadingPlan ? 'Завантаження...' : '+ Вибрати файл плану'}
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="label">Галерея планів (декілька фото)</label>
                  <button onClick={() => planPhotosInputRef.current?.click()} className="btn-primary py-1 px-3 text-xs" disabled={uploadingPlanPhotos}>
                    {uploadingPlanPhotos ? 'Завантаження...' : '+ Додати фото'}
                  </button>
                </div>
                
                <div className="grid grid-cols-3 gap-3">
                  {formData.planPhotos.map((url, idx) => (
                    <div key={idx} className="relative group aspect-video rounded-lg overflow-hidden border border-gray-800 bg-gray-950">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt="Plan" className="w-full h-full object-cover" />
                      <button onClick={() => removePlanPhoto(url)} className="absolute top-1 right-1 p-1 bg-red-500/80 rounded-full text-white opacity-0 group-hover:opacity-100 transition-opacity">✕</button>
                    </div>
                  ))}
                  {formData.planPhotos.length === 0 && (
                    <div className="col-span-3 text-center py-8 text-gray-500 border-2 border-dashed border-gray-800 rounded-xl">Галерея порожня</div>
                  )}
                </div>
                <input type="file" ref={planPhotosInputRef} onChange={handlePlanPhotosChange} accept="image/*" multiple className="hidden" />
              </div>

              <div className="pt-4 border-t border-gray-800 flex gap-3">
                <button onClick={() => setIsPlanModalOpen(false)} className="btn-secondary flex-1">Закрити</button>
                <button 
                  onClick={async () => {
                    try {
                      await apiFetch(`api/dormitories/${activeDormId}`, {
                        method: 'PATCH',
                        body: { 
                          planDocumentUrl: formData.planDocumentUrl,
                          planPhotos: formData.planPhotos
                        },
                      });
                      toast.success('Плани збережено');
                      setIsPlanModalOpen(false);
                      loadDorms();
                    } catch (e) {
                      toast.error('Помилка збереження');
                    }
                  }} 
                  className="btn-primary flex-1"
                >
                  Зберегти зміни
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
