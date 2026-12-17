# Carretea2

**Language / Idioma:** [Español](README.md) | **English**

Mobile application to organize social events, coordinate guests, split shared expenses with automatic balance/debt calculation, manage payment receipts, and sync events with Google Calendar.

Built with **Expo + React Native + TypeScript + Supabase**.

## Key Features

- **Events & schedule:** event creation and editing, participant management, personal schedule, and reminders.
- **Shared expenses & balances:** equal, exact-amount, percentage, or share-based splits with debt simplification across participants.
- **Payments & receipts:** payment reporting backed by image uploads in Supabase Storage and creditor confirmation.
- **Notifications & integrations:** push notifications via FCM, real-time updates, and optional Google Calendar sync via Edge Function.

## Architecture

- **`app/`:** **Expo Router** routes and screens (`(auth)` for login/signup with SMS verification and `(tabs)` for schedule, events, expense/event creation, notifications, and profile).
- **`components/`:** reusable UI components grouped by domain (`agenda/`, `eventos/`, `perfil/`, `ui/`).
- **`lib/`:** Supabase client (`lib/supabase.ts`), API layer (`lib/api/`), balance & split logic (`lib/api/gastos_logic.ts`, `lib/balances.ts`), real-time hooks (`lib/realtime/`), and utilities (`lib/utils/`).
- **`supabase/`:** SQL schema, RLS/RPC migrations, and Deno Edge Functions (`supabase/functions/google-calendar/`).
- **State & data:** **TanStack Query** for remote caching/sync and **Zustand** for local UI state.

## Prerequisites

- [Node.js](https://nodejs.org/) installed (LTS version).
- A **Development Build** (`expo-dev-client` / `npm run android`) or Android emulator to test native push notifications and Google OAuth (**Expo Go** no longer supports remote push notifications as of Expo SDK 53+).
- A [Supabase](https://supabase.com/) project configured with the repository schema and Edge Functions.

## Getting Started

1. Clone the repository

   ```bash
   git clone https://github.com/AshCrow13/Carretea2.git
   cd Carretea2
   ```

2. Install dependencies

   ```bash
   npm ci
   ```

3. Configure environment variables and Firebase

   - Copy `.env.example` to `.env` and fill in `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
   - For Android (FCM push notifications), place `google-services.json` in the project root (gitignored).

4. Configure Supabase (Database & Edge Functions)

   - Run the initial schema [supabase/schema.sql](supabase/schema.sql) or apply `supabase/migrations/` in chronological order.
   - Set server secrets for Google Calendar integration and CORS:
     ```bash
     supabase secrets set GOOGLE_CLIENT_ID=your_client_id GOOGLE_CLIENT_SECRET=your_client_secret ALLOWED_ORIGIN=https://your-allowed-origin
     ```
   - Deploy the `google-calendar` Edge Function:
     ```bash
     supabase functions deploy google-calendar
     ```

5. Start the development server

   ```bash
   npx expo start
   ```

   To build and open an Android Development Build:

   ```bash
   npm run android
   ```

## Useful Commands

| Command            | Purpose                                                      |
| ------------------ | ------------------------------------------------------------ |
| `npm ci`           | Install exact dependencies declared in the lockfile.         |
| `npx expo start`   | Start the Expo development server.                           |
| `npm run android`  | Build and launch the app on an Android emulator or device.   |
| `npx tsc --noEmit` | Check TypeScript types without emitting files.               |
| `npm run lint`     | Run ESLint across the project.                               |
| `npm test`         | Run unit tests with Vitest.                                  |

## Security Considerations

### Tradeoff in `verificar_duplicados` & rate limiting

The RPC function `public.verificar_duplicados(p_email, p_telefono)` is defined with `SECURITY DEFINER` and can be called before authentication completes during signup to check early whether an email or phone number is already registered (before sending an SMS code).

- **Tradeoff:** prioritizes user experience and avoids unnecessary OTP sends over a strict anti-enumeration policy, as the response indicates `email_existe` or `telefono_existe`.
- **Production recommendation:** enable and tune **rate limiting** in Supabase (Auth and API Gateway / PostgREST) or place a proxy/WAF with per-IP limits in front to mitigate automated account enumeration attempts.

## Git Workflow

This repository follows a branch-based workflow:

- **`main`:** stable release-ready code.
- **`develop`:** integration branch for ongoing work.
- Working branches (`feature/*`, `fix/*`, `docs/*`, `refactor/*`) branch off `develop` and merge back via Pull Request, where CI runs `npx tsc --noEmit`, `npm run lint`, and `npm test`.
