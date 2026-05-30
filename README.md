<div align="center">
  <img src="https://ik.imagekit.io/l8unwodoa/logo-placeholder.png" alt="WebDorm Logo" width="150" />
  <h1>🏢 WebDorm</h1>
  <p><strong>Сучасна, безпечна та комплексна система управління студентськими гуртожитками</strong></p>

  [![Next.js](https://img.shields.io/badge/Next.js-15.0-black?logo=next.js)](https://nextjs.org/)
  [![NestJS](https://img.shields.io/badge/NestJS-10.0-E0234E?logo=nestjs)](https://nestjs.com/)
  [![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16.0-336791?logo=postgresql)](https://www.postgresql.org/)
  [![Prisma](https://img.shields.io/badge/Prisma-5.0-2D3748?logo=prisma)](https://www.prisma.io/)
  [![Security](https://img.shields.io/badge/Security-AES--256--GCM-success.svg)]()
</div>

---

## 📖 Про проєкт

**WebDorm** — це дипломний проєкт, розроблений для автоматизації та діджиталізації процесів у студентських гуртожитках. Система об'єднує студентів, адміністрацію, майстрів, вахтерів та бухгалтерів у єдиному інтуїтивно зрозумілому середовищі. 

Особлива увага в проєкті приділена **безпеці персональних даних**, інфраструктурній надійності та зручності використання (UI/UX).

## ✨ Головні фішки (Features)

🛡️ **Військовий стандарт безпеки (AES-256-GCM)**
Усі завантажені документи (паспорти, ІПН, медичні довідки) шифруються на льоту за допомогою алгоритму AES-256-GCM (стандарт уряду США для Top Secret інформації) перед відправкою на CDN. Документи можна переглянути лише через тимчасові, одноразові `blob:` URL, що унеможливлює витік даних.

👥 **Розширена рольова модель (RBAC)**
Система підтримує 5 типів користувачів:
- **Студент**: подача заяв на поселення, оплата боргів, створення технічних заявок.
- **Вахтер**: контроль доступу, бронювання кімнат загального користування.
- **Майстер**: обробка технічних заявок (ремонт, сантехніка).
- **Бухгалтер**: імпорт боргів, фінансова статистика.
- **Адміністратор**: повний контроль над системою, створення гуртожитків, керування персоналом.

🔔 **Мультиканальні сповіщення**
- **Telegram Bot**: миттєві сповіщення про зміну статусу заявок, нові технічні завдання чи борги.
- **Email (Google Apps Script Proxy)**: надійна розсилка листів, що обходить блокування портів завдяки кастомному HTTP-шлюзу.

💳 **Інтеграція платежів (Stripe)**
Студенти можуть зручно оплачувати борги за проживання безпосередньо з особистого кабінету банківською карткою.

☁️ **Сучасна інфраструктура**
Зберігання медіа на ImageKit CDN, база даних на Neon Serverless Postgres, деплой на платформі Render.

---

## 🛠 Технологічний стек

### Frontend (Клієнт)
- **Next.js 15** (App Router, Server Actions, React 19)
- **Tailwind CSS** + Framer Motion (анімації)
- **NextAuth.js** (Аутентифікація + Google OAuth)
- **Zustand** (Управління станом)

### Backend (Сервер)
- **NestJS** 10 (Модульна архітектура)
- **Prisma ORM**
- **PostgreSQL** (Neon DB)
- **JWT** (access/refresh токени, Guards, Interceptors)

### Сервіси та Утиліти
- **ImageKit**: Швидка доставка зображень (CDN).
- **Stripe**: Процесинг платежів.
- **Telegram API**: Чат-бот для сповіщень.
- **Google Apps Script**: Кастомний проксі для відправки email.

---

## 🚀 Як запустити локально

### Попередні вимоги
- Node.js (>= 20.x)
- npm (або yarn/pnpm)
- База даних PostgreSQL (локально або хмарна, напр. Neon)

### 1. Клонування репозиторію
```bash
git clone https://git.ztu.edu.ua/ipz/2022-2026/vt-22-1/lupashyna-anastasiya/webdorm.git
cd webdorm
```

### 2. Налаштування Backend
```bash
cd backend/server
npm install
```
Створіть файл `.env` на основі `.env.example` та заповніть своїми даними (ключі Stripe, ImageKit, Database URL тощо).
```bash
# Запуск міграцій бази даних
npx prisma generate
npx prisma db push

# Запуск сервера
npm run start:dev
```
Бекенд буде доступний за адресою: `http://localhost:3000`

### 3. Налаштування Frontend
Відкрийте новий термінал:
```bash
cd frontend/client
npm install
```
Створіть файл `.env` та додайте:
```env
NEXT_PUBLIC_API_URL=http://localhost:3000
NEXTAUTH_SECRET=ваші_секретні_дані
NEXTAUTH_URL=http://localhost:3001
```
```bash
# Запуск клієнта
npm run dev
```
Фронтенд буде доступний за адресою: `http://localhost:3001`

---

## 📁 Структура проєкту

- `/backend/server/src` - сирцевий код NestJS бекенду (модулі, контролери, сервіси).
- `/backend/server/prisma` - схема бази даних Prisma.
- `/frontend/client/src/app` - сторінки та роутинг Next.js (App Router).
- `/frontend/client/src/components` - UI компоненти.
- `/frontend/client/src/lib` - утиліти, API-клієнт, шифрування.

---

## 📝 Ліцензія

Цей проєкт створено в рамках дипломної роботи. 
Усі права належать автору: **Анастасія Лупашина**. 
Використання в комерційних цілях без дозволу автора заборонено.

---
*Розроблено з ❤️ для зручного студентського життя.*
