# CutGrill backend

FastAPI serves the API under `/api`, authenticated kitchen/floor WebSockets,
and the built React app from the same port. Use the root README and Dockerfile
for the Hugging Face deployment.

From the project root, after installing requirements and building the frontend:

```bash
python run.py
```

The default port is 7860. `/health` reports health and `/api/docs` lists routes.
The root README documents demo accounts, variables, storage, and optional SMTP.

Core endpoints:
- POST `/api/auth/signup`, `/api/auth/login`
- GET `/api/auth/trial-status`; POST `/api/auth/subscribe` (demonstration)
- GET `/api/menu/categories`, `/api/menu/items`
- GET `/api/menu/items/all` (admin/manager)
- POST/PATCH menu items and POST their `/remove` or `/restore` actions
- GET/POST `/api/orders`; GET an individual order
- POST order `/lines`, `/send-to-kitchen`, `/settle`, `/void-request`, `/void-decide`
- GET `/api/kitchen/tickets`; PATCH ticket `/status`
- WS `/api/kitchen/ws` and `/api/kitchen/ws/floor`
- Public GET `/api/storefront/menu`, `/api/storefront/categories`; POST `/api/storefront/order`

The frontend authenticates WebSockets with the `cutgrill` subprotocol and JWT as
a second offered subprotocol. Tokens are not placed in WebSocket URLs.

Stock is decremented at settlement, not at item-add. Settlement rejects a stock
shortage and rolls the transaction back. OPEN voids are immediate; SENT voids
require manager/admin; SETTLED voids require admin. Recent orders can be reopened
from the order screen. Public checkout sends the order directly to the kitchen.

Run `python tests/smoke.py` from the project root for isolated regression checks.
Payments and subscription activation are simulated. This is a shared,
single-restaurant demonstration; see the root README for persistence limits.
