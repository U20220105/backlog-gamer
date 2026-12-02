# Backlog Gamer

Aplicación para llevar el registro personal de tus videojuegos: qué tienes pendiente, qué estás jugando, qué terminaste y cuántas horas le has dedicado. Cada usuario tiene su propia colección privada.

**Laboratorio 3 · Aplicación web y de escritorio con Electron · Universidad de Oriente (UNIVO)**

## Qué hace

- Registro de usuarios e inicio de sesión con sesión protegida (contraseñas con Argon2id, cookie `HttpOnly`, protección CSRF).
- Crear, ver, **editar** y eliminar juegos: título, plataforma, género, estado (Pendiente / Jugando / Terminado), horas jugadas, descripción, notas y etiquetas. Los datos se guardan en MongoDB Atlas.
- Portada y galería de imágenes por juego (Cloudinary).
- Búsqueda, filtros y dashboard con totales, gráficas y horas jugadas.
- **Dos versiones con el mismo código y la misma API:** web publicada en línea y aplicación de escritorio con Electron.

## Enlaces

- Versión web en línea: _(pegar aquí la URL del Static Site de Render)_
- Video de demostración: _(pegar aquí el enlace de YouTube)_

## Tecnologías

React 19 + Vite+ + Tailwind · Express 5 · MongoDB (Mongoose) · Cloudinary · Electron · Render

## Requisitos

- Node.js **26.13.1** y pnpm **12.18.0** (versiones fijadas en el proyecto)
- Una base en MongoDB Atlas y una cuenta de Cloudinary (gratuitas)

## Ejecutar en local (desarrollo)

```sh
pnpm install --frozen-lockfile
```

1. Copia `server/.env.example` como `server/.env` y completa `MONGODB_URI` y `SESSION_SECRET`. Nunca subas ese archivo al repositorio.
2. Carga los catálogos una sola vez (8 plataformas y 13 géneros):

   ```sh
   pnpm --filter @backlog/server seed:catalogs
   ```

3. Abre dos terminales:

   ```sh
   pnpm dev:server   # API en http://127.0.0.1:3000
   pnpm dev:client   # web en http://127.0.0.1:5173
   ```

4. Entra a **http://127.0.0.1:5173** (usa esa dirección, no `localhost`).

## Pruebas

```sh
pnpm check   # revisión del cliente React
pnpm test    # 23 pruebas de la API
pnpm build   # compila el cliente en client/dist
```

## Versión de escritorio (Electron, Windows)

La aplicación de escritorio abre el mismo cliente React y se conecta por HTTPS a la API publicada en Render; por eso necesita conexión a Internet y que la API esté desplegada.

1. Despliega la web y la API en Render siguiendo [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md).
2. Edita `electron/origins.js` y pon las URL HTTPS de tu API y de tu web. `webOrigin` debe ser idéntica a la variable `WEB_ORIGIN` de la API.
3. Instala las dependencias y abre la aplicación de escritorio:

   ```sh
   pnpm install --frozen-lockfile
   pnpm exec install-electron
   pnpm desktop
   ```

   Si la API estaba dormida (plan gratuito), la primera conexión puede tardar alrededor de 30 segundos.

4. Para generar el instalador de Windows:

   ```sh
   pnpm package:win
   ```

   En `release/` aparecen `Backlog-Gamer-Setup-0.1.0.exe` (instalador) y `Backlog-Gamer-Portable-0.1.0.exe` (sin instalación). Windows puede mostrar el aviso de SmartScreen porque el instalador no está firmado: elige **Más información → Ejecutar de todas formas**.

## Estructura

```
client/     React (interfaz web y de escritorio)
server/     API Express + MongoDB + Cloudinary + pruebas
electron/   proceso principal, puente seguro y empaquetado
docs/       guía de despliegue
```

## Seguridad

Los secretos (`.env`, claves de Atlas y Cloudinary) viven solo en tu equipo y en el panel de Render. El `.gitignore` los excluye del repositorio.
