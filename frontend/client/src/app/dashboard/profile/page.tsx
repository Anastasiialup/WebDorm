import { auth, signOut } from '@/auth';
import { redirect } from 'next/navigation';
import ProfilePhotoUpload from '@/components/profile/ProfilePhotoUpload';
import ProfileForm from '@/components/profile/ProfileForm';
import { apiFetch } from '@/lib/api';

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user) redirect('/auth/login');

  // Fetch fresh data from backend instead of relying on stale session
  let freshUser: any = null;
  try {
    freshUser = await apiFetch('api/upload/me');
  } catch (e) {
    freshUser = session.user;
  }

  const roleLabel: Record<string, string> = {
    ADMIN: 'Адміністратор',
    STUDENT: 'Студент',
    ACCOUNTANT: 'Бухгалтер',
    MASTER: 'Майстер',
    WATCHMAN: 'Вахтер',
  };

  return (
    <div className="min-h-screen bg-gray-950 p-6 flex flex-col items-center">
      {/* Wrapper */}
      <div className="max-w-xl w-full flex flex-col gap-6 animate-fade-in mt-10">
        {/* Header Block / Navigation */}
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold gradient-text">Особистий кабінет</h1>
          <a href="/dashboard" className="btn-ghost">
            ← Назад
          </a>
        </div>

        {/* Profile Card */}
        <div className="card p-8 flex flex-col items-center text-center gap-6 relative">
          
          <ProfilePhotoUpload currentAvatarUrl={freshUser.avatarUrl ?? freshUser.image ?? null} />

          <div className="w-full h-px bg-gray-800 my-2" />

          <ProfileForm />
        </div>

        {/* Action Panel */}
        <div className="card p-6 border-red-900/30">
          <div className="flex items-center justify-between">
             <div className="text-sm text-gray-300">
               Вийти з облікового запису на цьому пристрої
             </div>
             
             <form
                action={async () => {
                  'use server';
                  await signOut({ redirectTo: '/auth/login' });
                }}
              >
                <button type="submit" className="btn-danger">Вийти</button>
              </form>
          </div>
        </div>

      </div>
    </div>
  );
}
