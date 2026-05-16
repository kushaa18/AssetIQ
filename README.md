# AssetIQ

AssetIQ is a React + Vite web app for barcode-based inventory tracking, issuing, and returns. It integrates with Supabase for auth and data storage.

## Features
- Barcode scanning and display
- Product and item inventory management
- Issue and return workflows
- Role-based access via admin emails
- Supabase-backed authentication and data

## Tech Stack
- React + TypeScript
- Vite
- Tailwind CSS
- Supabase

## Getting Started

### Prerequisites
- Node.js 18+ (recommended)
- A Supabase project

### Install
```bash
npm install
```

### Environment Variables
Create a `.env` file in the project root:
```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY_HERE
```

### Supabase Setup
Follow the step-by-step guide in [SUPABASE_SETUP_GUIDE.md](SUPABASE_SETUP_GUIDE.md).

### Run Dev Server
```bash
npm run dev
```

Open http://localhost:5173

## Scripts
- `npm run dev` - Start dev server
- `npm run build` - Type check and build
- `npm run preview` - Preview production build

## Notes
- Do not commit `.env` files. The project already ignores them.
- See [db/](db/) for schema and data export helpers.