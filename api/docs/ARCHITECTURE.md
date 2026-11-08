# Ki?n tr?c

Hai ?ng d?ng ??c l?p: `api/` v? `frontend/`, kh?ng ph? thu?c package.json hay node_modules ? th? m?c g?c.

## API

- `index.ts`, `app.ts`: bootstrap v? Express app.
- `config/`, `database/`, `middleware/`, `modules/`, `utils/`: c?u h?nh v? nghi?p v?.
- `shared/`: domain, validation, policies d?nh cho API.
- `tests/`: unit tests v? Playwright E2E; screenshot l?u trong `docs/`.
- `sql/`, `uploads/`, `.env`: schema, file ng??i d?ng v? c?u h?nh ri?ng.
- `compose.yaml`: MySQL, project name `vcs_main` ?? gi? nguy?n volume hi?n c?.

## Frontend

- `src/app/`, `src/components/`, `src/features/`, `src/lib/`, `src/stores/`, `src/styles/`: giao di?n.
- `src/shared/`: domain/validation ??c l?p v?i API; ??ng b? h?p ??ng khi thay ??i.
- `tests/`: ki?m th? t?m ki?m frontend.

C?i ??t/ch?y/build/test trong t?ng th? m?c b?ng npm. Xem README ? g?c ?? bi?t l?nh c? th?.
Kh?ng thay ??i schema hay d? li?u khi t?ch ?ng d?ng.
