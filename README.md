# Proyecto GPS — Carretea

Aplicación móvil desarrollada con **Expo + React Native + TypeScript + Supabase**.

## Requisitos previos

- [Node.js](https://nodejs.org/) instalado (versión LTS).
- Un **Development Build** (`expo-dev-client` / `npm run android`) o emulador Android para probar notificaciones push nativas y Google OAuth (en **Expo Go** las notificaciones push remotas no están soportadas desde Expo SDK 53+).
- Proyecto en [Supabase](https://supabase.com/) configurado con el esquema y las Edge Functions del repositorio.

## Cómo empezar

1. Clonar el repositorio

   ```bash
   git clone https://github.com/nebcore/Proyecto_GPS-Carretea-APP.git
   cd Proyecto_GPS-Carretea-APP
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
   - Configura los secretos de servidor para la integración con Google Calendar:
     ```bash
     supabase secrets set GOOGLE_CLIENT_ID=tu_client_id GOOGLE_CLIENT_SECRET=tu_client_secret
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

| Comando              | Para qué sirve                                                 |
| -------------------- | -------------------------------------------------------------- |
| `npm ci`             | Instala exactamente las dependencias declaradas en el lockfile. |
| `npx expo start`     | Levanta el servidor de desarrollo.                             |
| `npm run android`    | Compila y abre la app en un emulador o dispositivo Android.    |
| `npx tsc --noEmit`   | Verifica errores de tipos TypeScript sin emitir archivos.      |
| `npm run lint`       | Ejecuta ESLint sobre el proyecto.                              |
| `npm test`           | Ejecuta las pruebas unitarias con Vitest.                      |

## Flujo de trabajo con Git

Este proyecto usa un flujo basado en Git Flow. Reglas básicas:

- **`main`**: contiene solo versiones estables y presentables (cada entrega o hito del proyecto).
- **`develop`**: rama de integración; aquí se reúne todo el trabajo en curso.
- Las ramas de funcionalidad salen de `develop` y vuelven a `develop`.
- Cuando `develop` está estable, se hace _merge_ a `main` y se marca la versión con un _tag_.
- **Nunca se trabaja directamente sobre `main` ni sobre `develop`**: siempre en una rama propia.

### Nombres de ramas

| Prefijo     | Para qué sirve           | Ejemplo                    |
| ----------- | ------------------------ | -------------------------- |
| `feature/`  | Una funcionalidad nueva  | `feature/login`            |
| `fix/`      | Corregir un bug          | `fix/calculo-gastos`       |
| `docs/`     | Cambios de documentación | `docs/readme`              |
| `refactor/` | Solo reorganizar código  | `refactor/registro-gastos` |

### Pasos para trabajar en una funcionalidad

1. Actualizar `develop` con lo último del repositorio

   ```bash
   git checkout develop
   git pull
   ```

2. Crear la rama de trabajo a partir de `develop`

   ```bash
   git checkout -b feature/nombre-de-la-tarea
   ```

3. Hacer commits a medida que avanzas

   ```bash
   git add .
   git commit -m "Descripción breve del cambio"
   ```

4. Subir la rama a GitHub

   ```bash
   git push -u origin feature/nombre-de-la-tarea
   ```

5. Abrir un **Pull Request** en GitHub **hacia `develop`** y esperar la revisión de un compañero.

6. Cuando el Pull Request se haya fusionado, borrar la rama local

   ```bash
   git checkout develop
   git pull
   git branch -d feature/nombre-de-la-tarea
   ```

### Publicar una versión estable

Cuando `develop` esté lista para una entrega o hito, se integra a `main`:

```bash
git checkout main
git pull
git merge develop
git push
git tag v0.1-prototipo
git push --tags
```

### Consideraciones

Posterior al desarrollo del prototipo se está considerando integrar ramas `release/` y `hotfix/` para preparar entregar y arreglos urgentes sobre `main`.
