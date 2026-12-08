# Narmada Watch

Citizen river basin observatory, pollution hotspot registry, ghat cleanup mobilization platform, and **Best from Waste** circular marketplace for the 1,312 km Narmada River Basin (Amarkantak to Bharuch).

## Core Features

- **Public Observatory & Interactive Basin Map**: Track CPCB Class A–D water quality across ten monitoring stations (`Dissolved Oxygen`, `BOD`, `pH`, `Turbidity`, `Fecal Coliform`, `TDS`), inspect seasonal hydrological trends (`Pre-Monsoon`, `Monsoon`, `Post-Monsoon`), and browse 9 major **Bathing Ghats** with live safety advisories.
- **Photo + GPS Pollution Reporting**: Citizens can capture or upload compressed field photos (`/api/uploads`), automatically lock GPS coordinates (`±m` accuracy) mapped to the nearest Narmada river stretch, corroborate neighbor reports, and compute risk scores.
- **Ghat Cleanup Drives & Weigh-In Tracking**: Organize and join ghat cleanups with dedicated volunteer roles (`Shoreline Cleanup`, `Water Sampling Kit`, `Waste Sorting & Weigh-in`, `Community Outreach`) and log kilograms of recovered waste.
- **Best from Waste Circular Marketplace (75% / 25% Split)**: List and purchase upcycled crafts made from recovered river plastics, temple floral offerings (`Nirmalya`), river silt & clay, and driftwood. Every purchase enforces a **75% citizen maker / 25% platform developer** revenue split in Firestore with itemized order tracking and fulfillment status.
- **Local Stretch Leaderboards & Usage Guide**: Regional rankings across `Upper Basin`, `Central MP`, `Nimar & Malwa`, and `Lower Estuary`, personal milestone tracking, and an interactive on-screen pointer guide.
- **Open Data Export**: Export Stations, Seasonal Comparisons, Bathing Ghats, Hotspots, Cleanup Drives, Leaderboards, and Best-from-Waste Revenue Ledgers as UTF-8 CSV files or a combined JSON bundle.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Backend**: Node.js, Express (`server.ts`) for `/api/uploads`, `/api/inquiries`, and SPA serving
- **Database & Auth**: Firebase Authentication (Google Sign-In) & Cloud Firestore (`firebase-blueprint.json`, `firestore.rules`)

## Getting Started

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment & Firebase**
   - Copy `.env.example` to `.env` if needed for local overrides.
   - Ensure `firebase-applet-config.json` points to your Firebase project and Firestore database ID, and deploy `firestore.rules`.

3. **Run in development (port 3000)**

   ```bash
   npm run dev
   ```

4. **Type-check & build for production**

   ```bash
   npm run lint
   npm run build
   npm start
   ```

## Push to GitHub

From your local terminal (authenticated with GitHub):

```bash
git init -b main
git remote add origin https://github.com/husainaa8/Narmada-Watch-.git
git add .
git commit -m "Initial commit: Narmada Watch"
git push -u origin main
```
