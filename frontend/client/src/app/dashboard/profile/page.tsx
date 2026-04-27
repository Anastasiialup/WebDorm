import { auth, signOut } from '@/auth';
import { redirect } from 'next/navigation';
import ProfilePhotoUpload from '@/components/profile/ProfilePhotoUpload';

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user) redirect('/auth/login');

  const { user } = session;

  const roleLabel: Record<string, string> = {
    ADMIN: 'Адміністратор',
    STUDENT: 'Студент',
    ACCOUNTANT: 'Бухгалтер',
    MASTER: 'Майстер',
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
          
          <ProfilePhotoUpload currentAvatarUrl={user.image ?? null} />

          <div className="flex flex-col gap-1">
            <h2 className="text-2xl font-bold text-gray-100">{user.name || user.email}</h2>
            <p className="text-gray-400">{user.email}</p>
            <div className="mt-2 text-center">
              <span className="badge badge-purple">{roleLabel[user.role] ?? user.role}</span>
            </div>
          </div>

          <div className="w-full h-px bg-gray-800 my-2" />

          {/* Description Section */}
           <div className="w-full text-left flex flex-col gap-2 p-4 bg-gray-800/30 rounded-xl">
              <span className="text-xs text-gray-500 uppercase font-semibold">Опис користувача</span>
              <p className="text-sm text-gray-300">
                  Використовуйте цей особистий кабінет для керування своїми налаштуваннями. Якщо вам потрібно оновити іншу інформацію, зверніться до адміністратора гуртожитку.
              </p>
           </div>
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
