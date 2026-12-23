<div align="center">

# Maison Valen

### A no-code boutique commerce experience

Customize the look and content of your storefront from an admin workspace—without editing source code for routine brand and page changes.

[Features](#-what-you-can-do) · [Quick start](#-quick-start) · [Admin guide](#-customize-your-store) · [Architecture](#-how-it-works) · [Configuration](#-configuration) · [Scripts](#-available-scripts)

![TypeScript](https://img.shields.io/badge/TypeScript-7-blue?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white)
![MongoDB](https://img.shields.io/badge/Database-MongoDB-47A248?logo=mongodb&logoColor=white)
![Three.js](https://img.shields.io/badge/3D-Three.js-black?logo=threedotjs&logoColor=white)

</div>

> Maison Valen is a full-stack boutique ecommerce demo with a live storefront and an admin CRM/content studio. Make routine merchandising, theme, and page-layout changes through the admin UI; code changes are still needed to add or change application behavior.

## ✨ What you can do

| Storefront | Admin studio |
| --- | --- |
| Browse collections and products, search, view product details, and continue through checkout flows. | Manage products, orders, customers, leads, and customer segments. |
| Explore editorial content, flagship locations, and an interactive Three.js atelier scene. | Adjust brand identity, colors, typography, and layout styles with theme presets. |
| Experience pages rendered from published store content and theme settings. | Build pages from reusable sections, preview desktop/tablet/mobile layouts, save drafts, publish updates, and roll back versions. |

Additional admin areas cover menus/pages, media, marketing/SEO analytics, roles/audit, and an AI studio. Gemini-powered functionality requires a configured API key.

## 🚀 Quick start

### Requirements

- Node.js and npm
- MongoDB (optional for local development; see [database behavior](#database-behavior))

```bash
git clone https://github.com/Kartikcc123/Boutique-website.git
cd Boutique-website
npm install
cp .env.example .env
```

Edit `.env` to add any integrations you want to use, then start the app:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the storefront or [http://localhost:3000/admin](http://localhost:3000/admin) for the admin area. On first use, follow the admin setup flow to create the initial Super Admin account.

## 🎨 Customize your store

1. Sign in at `/admin` and open the relevant admin workspace.
2. Use **Theme Studio** to adjust the brand, palette, typography, and layout or select a preset.
3. Use the **Visual Website Builder** to compose pages with storefront sections and preview them at different viewport sizes.
4. Save changes as a draft, review the storefront, then publish. Published versions can be rolled back from the builder.

These tools change stored store settings and page content rather than source files. Adding new component types or custom application logic still requires development work.

## 🧭 How it works

```mermaid
flowchart LR
  Visitor[Shopper] --> Storefront[React storefront]
  Admin[Store admin] --> Studio[Admin CRM and visual studio]
  Storefront --> API[Express API and auth]
  Studio --> API
  API --> Data[(MongoDB via Mongoose)]
  API -. MongoDB not configured .-> Local[(Local JSON store)]
  Storefront --> Scene[Three.js atelier scene]
```

### Technology

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, and Framer Motion
- **Server and authentication:** Express, TypeScript, and JWT-based admin/customer auth
- **Data:** MongoDB with Mongoose; a local JSON document store is used when MongoDB is not configured or unavailable
- **Interactive 3D:** Three.js
- **Optional integrations:** Gemini AI, Google Maps, Razorpay, WhatsApp, and SMTP configuration

**Stack clarification:** This repository currently uses Vite + React for the frontend and Express for its API/auth server. It does not use Next.js.

## ⚙️ Configuration

The repository includes [`.env.example`](.env.example). Copy it to `.env` and set only the keys for features you need. Keep `.env` private and never commit real credentials.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB connection string. If omitted or the connection fails, the server falls back to `.data/maison_valen.store.json`. |
| `GEMINI_API_KEY` | Enables server-side Gemini AI calls in the AI studio. |
| `APP_URL` | Public URL for the deployed app. |
| `VITE_GOOGLE_MAPS_API_KEY` | Browser key for Google Maps features. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Optional payment-provider configuration. Keep the secret server-side. |
| `WHATSAPP_API_TOKEN`, `SMTP_URL` | Optional messaging/email integration configuration. |

### Database behavior

With a valid `MONGODB_URI`, the server connects to MongoDB. Without one—or if the connection cannot be established—it persists data in the local `.data` directory. The local store is convenient for development, but use a managed/persistent database for deployments where data must survive instance replacement.

## 🧰 Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Express server with the Vite development middleware. |
| `npm run build` | Build the frontend assets with Vite. |
| `npm run lint` | Run the TypeScript compiler without emitting files. |
| `npm start` | Start the server entry point. |
| `npm run preview` | Preview the Vite build. |

## 📁 Project map

```text
server.ts                    Express server, API routes, and Vite integration
server/auth.ts               Authentication and authorization helpers
server/db/                   Mongoose models, seed data, and data store
server/ai.ts                 Gemini AI routes
src/App.tsx                  App routing and storefront bootstrap
src/components/admin/        Admin CRM, theme studio, and page builder
src/components/storefront/   Ecommerce storefront components
src/components/three/        Three.js atelier experience
src/types/commerce.ts        Shared commerce and store types
```

## 🔐 Security and deployment notes

- Create the initial admin account through the first-run setup and use a strong unique password.
- Configure production secrets in your hosting provider rather than committing them to `.env`.
- Use MongoDB with persistent backups for production; the local JSON fallback is intended for development and lightweight previews.
- Configure and restrict browser API keys (such as Google Maps) in the provider console.

## 📄 License

See the source file headers and repository metadata for licensing terms.
