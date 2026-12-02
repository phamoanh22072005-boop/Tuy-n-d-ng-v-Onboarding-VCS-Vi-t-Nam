# VCS Talent

D? ?n g?m hai ?ng d?ng ??c l?p, kh?ng d?ng npm workspaces.

- `frontend/`: React + Vite, dependencies v? lockfile ri?ng.
- `api/`: Express + MySQL, dependencies v? lockfile ri?ng; ch?a t?i li?u, ki?m th? API/E2E, c?u h?nh Docker v? uploads.

## Ch?y API

```powershell
cd api
npm install
docker compose --env-file .env up -d mysql
npm run dev
```

N?u ch?a c? `.env`, sao ch?p `.env.example` th?nh `.env` v? c?u h?nh database, JWT_SECRET tr??c khi ch?y.
Ch? ch?y `npm run db:init` v? `npm run db:seed` khi thi?t l?p database m?i, kh?ng c?n ch?y l?i v?i d? li?u hi?n c?.

API: http://127.0.0.1:4000/api/health

## Ch?y frontend (terminal kh?c)

```powershell
cd frontend
npm install
npm run dev
```

Giao di?n: http://localhost:5173. Trang tuy?n d?ng: http://localhost:5173/careers.
Vite proxy `/api` ??n http://127.0.0.1:4000.

## Build v? ki?m th?

Trong t?ng ?ng d?ng: `npm run build`, `npm run typecheck`, `npm test`.
Trong `api/`: `npm run test:e2e` (c?n c? hai d?ch v? ?ang ch?y, MySQL demo v? Chrome).
Production: host `frontend/dist` ri?ng, reverse proxy `/api` sang API c?ng origin; c?u h?nh APP_URL v? HTTPS t??ng ?ng. API ch?y b?ng `npm start`.

## D? li?u v? m? d?ng chung

- Gi? nguy?n `api/.env`, `api/uploads` v? Docker volume `vcs_main_mysql_data`.
- `api/.mysql` l? d? li?u MySQL c?c b? c? ???c gi? l?i ?? tr?nh m?t d? li?u; kh?ng ph?i database Docker ?ang d?ng.
- Domain/validation n?m t?i `api/shared` v? `frontend/src/shared`. ??y l? hai b?n ??c l?p; khi thay ??i h?p ??ng d? li?u ph?i c?p nh?t c? hai.
- T?i li?u nghi?p v? v? tham chi?u c? ???c gi? t?i `api/docs`; c?c h??ng d?n workspace trong t?i li?u c? ?? l?i th?i, d?ng h??ng d?n trong README n?y.

## T?i kho?n demo

Theo d? li?u seed: `admin`, `hr`, `manager`, `director`, `interviewer`.
M?t kh?u: `Vcs@2026Demo!`. Ch? d?ng trong m?i tr??ng th? nghi?m.
# Business record storage

Business modules use 14 physical MySQL tables with a read-only cross-module
`records` view. See [physical table mapping and migration instructions](docs/physical-business-tables.md).

## Demo đánh giá hội nhập

Xem [dữ liệu mẫu, tài khoản và hướng dẫn Trưởng phòng → HR kết luận](docs/huong-dan-demo-danh-gia-hoi-nhap.md).
Trong `api/`, bật `SEED_DEMO=true` rồi chạy `npm run db:seed:evaluations` để bổ sung bốn hồ sơ mẫu.
