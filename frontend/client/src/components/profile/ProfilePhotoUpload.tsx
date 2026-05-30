'use client';

import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api';

export default function ProfilePhotoUpload({
  currentAvatarUrl,
}: {
  currentAvatarUrl: string | null;
}) {
  const [avatarUrl, setAvatarUrl] = useState(currentAvatarUrl === 'undefined' ? null : currentAvatarUrl);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await apiFetch<{ url: string }>('api/upload/profile-photo', {
        method: 'POST',
        body: formData,
      });

      setAvatarUrl(res.url);
      
      // Still refresh in background to sync other components
      router.refresh();
    } catch (err: any) {
      if (err.message?.includes('401')) {
        setError('Сесія закінчилася. Будь ласка, вийдіть з акаунту та увійдіть знову.');
      } else {
        setError(err.message || 'Помилка завантаження фото');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Avatar Circle */}
      <div 
        className="relative w-32 h-32 rounded-full border border-gray-700 bg-gray-800 overflow-hidden group cursor-pointer"
        onClick={() => fileInputRef.current?.click()}
      >
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt="Profile" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-4xl text-gray-500">
            👤
          </div>
        )}

        {/* Hover overlay */}
        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-sm font-medium text-white flex-col gap-1">
          {loading ? (
             <span className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              <span>📷</span>
              <span>Змінити</span>
            </>
          )}
        </div>
      </div>

      {error && <div className="text-red-400 text-xs">{error}</div>}

      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        className="hidden"
        title="Choose a profile photo"
      />
    </div>
  );
}
