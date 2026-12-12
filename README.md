# FreshPod Unified Next.js Platform

Single, unified Next.js 16 full-stack application combining the FreshPod frontend dashboard, multi-tenant API, MongoDB models, Firebase Admin sync, MQTT telemetry/SSE stream, Razorpay payment gateway, and ESP32 OTA firmware management.

## Architecture

- **Next.js Server Functions (`src/actions/`)**: Authenticated, Zod-validated `'use server'` actions for all dashboard mutations and queries.
- **HttpOnly Cookie Sessions (`src/server/auth/`)**: Access (`15m`) and refresh (`7d`) JWTs stored exclusively in `HttpOnly` cookies (never `localStorage`), with automatic transparent refresh and `src/proxy.ts` route guarding.
- **Background Runtime (`src/instrumentation.ts`)**: Initializes MongoDB Atlas, Firebase Admin RTDB sync, and the MQTT broker listener once at server startup.
- **Hardware & Streaming Route Handlers (`src/app/api/`, `src/app/firmware/`)**:
  - `GET /api/events` — Server-Sent Events (SSE) live stream backed by MQTT
  - `POST /api/payment/create`, `GET /api/payment/status` — ESP32 Razorpay payment loop
  - `GET /firmware/:machineId`, `GET /firmware/:machineId/:qrvalue` — ESP32 OTA endpoints
  - `GET /api/health` — System health status

## Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run typecheck
npm run build
npm start
```
