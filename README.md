# Трекер завозів у секонд-хендах

Вебапка для групи друзів: показує на карті й у списку, куди піти сьогодні та в найближчі 7 днів і до котрої там відчинено, та веде журнал фактичних завозів («Завіз був» / «Завозу не було»), який одразу впливає на прогноз. Next.js (App Router) + Supabase (Postgres, вхід за поштою й паролем, RLS), деплой на Vercel. Інтерфейс українською, дати за `Europe/Kyiv`, дні тижня `0 = понеділок`.

## Локальна розробка

Потрібні Node.js 20+ (краще 22), Docker.

```bash
npm install
npx supabase start          # локальний стек (перевірено з supabase CLI 2.121.0; `npx supabase@latest`)
scripts/e2e-env.sh          # створює .env.local із `supabase status` (файл у .gitignore)
npm run dev                 # http://127.0.0.1:3000
```

`supabase db reset` застосовує міграції `supabase/migrations/*` і `supabase/seed.sql`: у seed є користувач **`test@example.com`** з паролем `test-password`, два магазини й правила завозів.
Студія: <http://127.0.0.1:54323>.
Зупинити стек: `npx supabase stop`.

## Тести

- `npm test` — юніт-тести (vitest) для `lib/*` і чистої логіки форм.
- `npm run e2e` — Playwright проти **реального** локального Supabase: реєстрація і вхід за паролем, створення магазину, відмітка завозу, перевірка доступу. Передумови: `npx supabase start`, `scripts/e2e-env.sh`, один раз `npx playwright install chromium`. Playwright сам збирає й запускає застосунок (`npm run build && npm run start -- -H 127.0.0.1`) — тобто тестується той самий production-білд, що їде на Vercel.
- Тести перезапускні на тій самій БД: магазин створюється з унікальною назвою й видаляється наприкінці; нові користувачі `e2e-…@example.com` лишаються в `auth.users` — це нешкідливо; чисту БД дає `npx supabase db reset`.
- SQL-тести політик і `save_store`: `docker exec -i supabase_db_second-hand-tracker psql -U postgres -v ON_ERROR_STOP=1 < supabase/tests/rls.sql` (і `save_store.sql`); обидва завершуються `ROLLBACK`.

## Продакшн

1. Створи проєкт на <https://supabase.com>.
2. Прив’яжи й застосуй міграції:
   ```bash
   npx supabase link --project-ref <ref>
   npx supabase db push
   ```
   **Не запускай `seed.sql` у продакшні** (тестовий користувач і магазини — лише для локальної розробки).
3. Authentication → Sign In / Providers → Email: провайдер увімкнено, **Confirm email = OFF**, інакше реєстрація чекатиме на лист. SMTP не потрібен: застосунок листів не надсилає.
4. Доступ має **кожен, хто зареєструвався**: бачить усе, змінює години й графіки, видаляє лише свої магазини та відмітки. Коли всі друзі зареєструвалися, реєстрацію можна закрити там само: **Allow new users to sign up = OFF**.
5. Забутий пароль листом не відновити. Новий задає власник у SQL editor:
   ```sql
   update auth.users set encrypted_password = extensions.crypt('НОВИЙ_ПАРОЛЬ', extensions.gen_salt('bf'))
   where email = 'friend@example.com';
   ```
6. Vercel: імпортуй репозиторій і задай змінні оточення `NEXT_PUBLIC_SUPABASE_URL` та `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Project Settings → API), потім Deploy.
7. На телефоні відкрий сайт і «Додати на головний екран».

## Відомі обмеження

- Service worker немає: холодне завантаження без мережі не працює (є лише банер офлайну для вже відкритої сторінки).
- Пошту при реєстрації ніхто не перевіряє: зареєструватися можна й з чужою адресою.
- Таблиця `allowed_emails` лишилася, але не діє (див. `0004_open_registration.sql`).
- Карта: плитки OpenStreetMap (потрібна атрибуція, вона вже на карті), пошук адреси — публічний Nominatim (≈1 запит/сек, пошук обмежено Україною через `GEOCODE_COUNTRIES` у `lib/config.ts`). Для 5–20 друзів цього досить; якщо колись вийдете за межі такого навантаження, налаштуй власний геокодер і задай його адресу змінною `GEOCODER_URL` на Vercel.
