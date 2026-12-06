# CutGrill frontend

React/Vite frontend for the POS, admin, kitchen, registration, and public shop.

For a production-style local run, use `npm ci` and `npm run build` here, then
`python run.py` at the project root. The backend serves `dist/` and the API at
http://127.0.0.1:7860.

For frontend development, run the backend on port 7860 and use `npm run dev`
here. Vite proxies `/api` and WebSockets to that backend. The default API base
is `/api`, so hosted browsers use the same HTTPS origin automatically.

`VITE_API_BASE` is an optional build-time override for a deliberately separate
backend. It is not needed for Hugging Face. Kitchen/floor sockets automatically
use wss on HTTPS, include authentication, and reconnect after interruption.

See the root README for Hugging Face upload instructions and demo accounts.
