# Carretea2

**Idioma / Language:** **Español** | [English](README.en.md)

Aplicación móvil para organizar eventos sociales, coordinar invitados, dividir gastos compartidos con cálculo automático de balances/deudas, gestionar comprobantes de pago y sincronizar eventos con Google Calendar.

Desarrollada con **Expo + React Native + TypeScript + Supabase**.

## Funcionalidades principales

- **Eventos y agenda**: creación y edición de eventos, gestión de participantes, agenda personal y recordatorios.
- **Gastos compartidos y balances**: división equitativa, por montos exactos, porcentual o por cuotas, con simplificación de deudas entre participantes.
- **Pagos y comprobantes**: reporte de pagos con respaldo de imagen en Supabase Storage y confirmación por parte del acreedor.
- **Notificaciones e integraciones**: notificaciones push vía FCM, actualizaciones en tiempo real y sincronización opcional con Google Calendar mediante Edge Function.

## Arquitectura

- **`app/`**: rutas y pantallas basadas en **Expo Router** (`(auth)` para login/registro con verificación SMS y `(tabs)` para agenda, eventos, creación de gastos/eventos, notificaciones y perfil).
- **`components/`**: componentes reutilizables de UI agrupados por dominio (`agenda/`, `eventos/`, `perfil/`, `ui/`).
- **`lib/`**: cliente Supabase (`lib/supabase.ts`), capa de API (`lib/api/`), lógica de cálculo y balances (`lib/api/gastos_logic.ts`, `lib/balances.ts`), hooks de tiempo real (`lib/realtime/`) y utilidades (`lib/utils/`).
- **`supabase/`**: esquema SQL, migraciones RLS/RPC y Edge Functions Deno (`supabase/functions/google-calendar/`).
- **Estado y datos**: **TanStack Query** para caché y sincronización remota, y **Zustand** para estado local de interfaz.

## Requisitos previos

- [Node.js](https://nodejs.org/) instalado (versión LTS).
- Un **Development Build** (`expo-dev-client` / `npm run android`) o emulador Android para probar notificaciones push nativas y Google OAuth (en **Expo Go** las notificaciones push remotas no están soportadas desde Expo SDK 53+).
- Proyecto en [Supabase](https://supabase.com/) configurado con el esquema y las Edge Functions del repositorio.

## Cómo empezar

1. Clonar el repositorio

   ```bash
   git clone https://github.com/AshCrow13/Carretea2.git
   cd Carretea2
   ```

2. Instalar las dependencias

   ```bash
   npm ci
   ```

3. Configurar variables de entorno y Firebase

   - Copia `.env.example` a `.env` y completa `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
   - Para Android (notificaciones push vía FCM), coloca el archivo `google-services.json` en la raíz del proyecto (ignorado por Git).

4. Configurar Supabase (Base de datos y Edge Functions)

   - Ejecuta el esquema inicial [supabase/schema.sql](supabase/schema.sql) o aplica las migraciones de `supabase/migrations/` en orden cronológico.
   - Configura los secretos de servidor para la integración con Google Calendar y CORS:
     ```bash
     supabase secrets set GOOGLE_CLIENT_ID=tu_client_id GOOGLE_CLIENT_SECRET=tu_client_secret ALLOWED_ORIGIN=https://tu-origen-permitido
     ```
   - Despliega la Edge Function `google-calendar`:
     ```bash
     supabase functions deploy google-calendar
     ```

5. Iniciar el servidor de desarrollo

   ```bash
   npx expo start
   ```

   Para compilar y abrir un Development Build en Android:

   ```bash
   npm run android
   ```

## Comandos útiles

| Comando            | Para qué sirve                                                 |
| ------------------ | -------------------------------------------------------------- |
| `npm ci`           | Instala exactamente las dependencias declaradas en el lockfile. |
| `npx expo start`   | Levanta el servidor de desarrollo.                             |
| `npm run android`  | Compila y abre la app en un emulador o dispositivo Android.    |
| `npx tsc --noEmit` | Verifica errores de tipos TypeScript sin emitir archivos.      |
| `npm run lint`     | Ejecuta ESLint sobre el proyecto.                              |
| `npm test`         | Ejecuta las pruebas unitarias con Vitest.                      |

## Consideraciones de seguridad

### Tradeoff de `verificar_duplicados` y rate limiting

La función RPC `public.verificar_duplicados(p_email, p_telefono)` está definida con `SECURITY DEFINER` y puede ser invocada antes de completar la autenticación durante el flujo de registro para validar tempranamente si un correo o teléfono ya está registrado (antes de enviar el código SMS).

- **Tradeoff**: prioriza la experiencia de usuario y evita envíos innecesarios de OTP sobre una política estricta de anti-enumeración, ya que la respuesta indica si `email_existe` o `telefono_existe`.
- **Recomendación para producción**: habilitar y ajustar **rate limiting** en Supabase (Auth y API Gateway / PostgREST) o anteponer un proxy/WAF con límites por IP para mitigar intentos automatizados de enumeración de cuentas.

## Flujo de trabajo con Git

El repositorio sigue un flujo basado en ramas:

- **`main`**: contiene código estable listo para publicación.
- **`develop`**: rama de integración para el trabajo en curso.
- Las ramas de trabajo (`feature/*`, `fix/*`, `docs/*`, `refactor/*`) salen de `develop` y se integran mediante Pull Request hacia `develop`, donde CI ejecuta `npx tsc --noEmit`, `npm run lint` y `npm test`.
