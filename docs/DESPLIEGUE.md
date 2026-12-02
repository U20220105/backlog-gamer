# Despliegue: Atlas + Cloudinary + Render + Electron

Orden recomendado. Usa siempre datos ficticios en pruebas y nunca pegues claves en el repositorio.

## 1. MongoDB Atlas (base de datos)

1. Crea un clúster gratuito (M0) en <https://www.mongodb.com/cloud/atlas>.
2. **Database Access** → crea un usuario con permiso de lectura y escritura y guarda su clave.
3. **Network Access** → agrega tu IP actual (para cargar los catálogos desde tu PC).
4. **Connect → Drivers** → copia la cadena `mongodb+srv://…` y añade el nombre de la base (`/backlog`) antes del `?`.
5. Esa cadena va en `server/.env` (`MONGODB_URI`) y luego en Render.

## 2. Cloudinary (portadas)

1. Crea una cuenta gratuita en <https://cloudinary.com>.
2. En el panel copia **Cloud name**, **API Key** y **API Secret**.

## 3. Cargar los catálogos

Con `server/.env` completo, desde la raíz del proyecto:

```sh
pnpm --filter @backlog/server seed:catalogs
```

Debe indicar 8 plataformas y 13 géneros. Hazlo sobre la **misma base** que usará Render.

## 4. GitHub

Sube el proyecto desde la raíz (no la carpeta anidada). Antes del primer commit comprueba con `git status` que **no** aparezca `server/.env`.

## 5. Render

### 5.1 API (Web Service)

- New + → **Web Service** → tu repositorio. Plan **Free**. Root Directory: vacío.
- Build Command: `npx --yes pnpm@12.18.0 --filter @backlog/server install --prod --frozen-lockfile`
- Start Command: `node server/src/index.js`
- Advanced → Health Check Path: `/api/health`
- Environment: `NODE_VERSION=26.13.1`, `NODE_ENV=production`, `SKIP_INSTALL_DEPS=true`, `SESSION_SECRET` (usa Generate), `MONGODB_URI`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` y `WEB_ORIGIN` (se completa en el paso 5.3).
- En **Connect → Outbound IP Addresses** copia los rangos y agrégalos en Atlas → Network Access.
- Comprueba `https://TU-API.onrender.com/api/health` → `{"status":"ok"}`.

### 5.2 Web (Static Site)

- New + → **Static Site** → mismo repositorio. Root Directory: vacío. Publish Directory: `client/dist`.
- Build Command: `npx --yes pnpm@12.18.0 --filter @backlog/client install --prod=false --frozen-lockfile && npx --yes pnpm@12.18.0 --filter @backlog/client build`
- Environment: `NODE_VERSION=26.13.1`, `SKIP_INSTALL_DEPS=true`.
- **Redirects/Rewrites**, en este orden:
  1. Rewrite `/api/*` → `https://TU-API.onrender.com/api/*`
  2. Rewrite `/*` → `/index.html`

### 5.3 Conectar ambos

Pon en `WEB_ORIGIN` de la API la URL exacta del Static Site (HTTPS, sin barra final) y vuelve a desplegar la API.

## 6. Verificar la web publicada

Abre la URL, regístrate (contraseña de 12 o más caracteres), cierra sesión, entra de nuevo, crea un juego, edítalo, recarga y confirma que los cambios siguen ahí. Sube una portada.

## 7. Escritorio

Edita `electron/origins.js` con tus dos URL y ejecuta `pnpm package:win` (ver README).
