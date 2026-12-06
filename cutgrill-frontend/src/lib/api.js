const API_BASE = (import.meta.env.VITE_API_BASE || "/api").replace(/\/$/, "");
let memoryToken = null;

export function accessToken() {
  try { return localStorage.getItem("cutgrill_token") || memoryToken; }
  catch { return memoryToken; }
}

export function setAccessToken(token) {
  memoryToken = token;
  try {
    if (token) localStorage.setItem("cutgrill_token", token);
    else localStorage.removeItem("cutgrill_token");
  } catch { /* Keep the current session usable in storage-restricted iframes. */ }
}

function authHeaders() {
  const token = accessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request(path, { method = "GET", body, auth = true } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth) Object.assign(headers, authHeaders());

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    // no body
  }

  if (!res.ok) {
    if (res.status === 401 && auth) {
      setAccessToken(null);
      window.dispatchEvent(new Event("cutgrill:logout"));
    }
    const message = data?.detail || `Request failed (${res.status})`;
    const err = new Error(typeof message === "string" ? message : JSON.stringify(message));
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  requestOrganizationSetup: (payload) => request("/organizations/inquiries", { method: "POST", body: payload, auth: false }),
  login: (payload) => request("/auth/login", { method: "POST", body: payload, auth: false }),
  trialStatus: () => request("/auth/trial-status"),
  subscribe: () => request("/auth/subscribe", { method: "POST" }),

  categories: () => request("/menu/categories", { auth: false }),
  menuItems: () => request("/menu/items", { auth: false }),
  allMenuItems: () => request("/menu/items/all"),
  createMenuItem: (payload) => request("/menu/items", { method: "POST", body: payload }),
  updateMenuItem: (id, payload) => request(`/menu/items/${id}`, { method: "PATCH", body: payload }),
  removeMenuItem: (id) => request(`/menu/items/${id}/remove`, { method: "POST" }),
  restoreMenuItem: (id) => request(`/menu/items/${id}/restore`, { method: "POST" }),

  createOrder: (payload) => request("/orders", { method: "POST", body: payload }),
  orders: () => request("/orders"),
  getOrder: (id) => request(`/orders/${id}`),
  addLine: (id, payload) => request(`/orders/${id}/lines`, { method: "POST", body: payload }),
  sendToKitchen: (id) => request(`/orders/${id}/send-to-kitchen`, { method: "POST" }),
  settleOrder: (id) => request(`/orders/${id}/settle`, { method: "POST" }),
  requestVoid: (id, payload) => request(`/orders/${id}/void-request`, { method: "POST", body: payload }),
  decideVoid: (id, payload) => request(`/orders/${id}/void-decide`, { method: "POST", body: payload }),

  kitchenTickets: () => request("/kitchen/tickets"),
  updateTicketStatus: (lineId, status) =>
    request(`/kitchen/tickets/${lineId}/status`, { method: "PATCH", body: { status } }),

  storefrontMenu: () => request("/storefront/menu", { auth: false }),
  storefrontCategories: () => request("/storefront/categories", { auth: false }),
  placeStorefrontOrder: (payload) => request("/storefront/order", { method: "POST", body: payload, auth: false }),
};

export function wsUrl(path) {
  const url = new URL(`${API_BASE}${path}`, window.location.origin);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.toString();
}

export { API_BASE };

export function connectLive(path, onChange, onConnection = () => {}) {
  let socket;
  let timer;
  let stopped = false;
  const connect = () => {
    if (stopped || !accessToken()) return;
    socket = new WebSocket(wsUrl(path), ["cutgrill", accessToken()]);
    socket.onopen = () => { onConnection(true); onChange(); };
    socket.onmessage = () => onChange();
    socket.onerror = () => socket.close();
    socket.onclose = () => {
      onConnection(false);
      if (!stopped) timer = setTimeout(connect, 2000);
    };
  };
  timer = setTimeout(connect, 0);
  return () => { stopped = true; clearTimeout(timer); socket?.close(); };
}
