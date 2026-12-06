"""Run against a disposable local instance; never touches the normal app database."""
import asyncio
from datetime import datetime, timedelta
import json
import os
from pathlib import Path
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

ROOT = Path(__file__).resolve().parents[1]
checks = []


def check(name, condition=True):
    assert condition, name
    checks.append(name)


def run():
    with tempfile.TemporaryDirectory(prefix="cutgrill-smoke-") as tmp:
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        base = f"http://127.0.0.1:{port}"
        env = {**os.environ, "PORT": str(port), "HOST": "127.0.0.1",
               "DATA_DIR": str(Path(tmp) / "data"), "SEED_DEMO_DATA": "true",
               "SMTP_HOST": "", "SMTP_USERNAME": "", "SMTP_PASSWORD": ""}
        env.pop("DATABASE_URL", None)
        env.pop("SECRET_KEY", None)
        log = open(Path(tmp) / "server.log", "w+")
        proc = None

        def start():
            p = subprocess.Popen([sys.executable, str(ROOT / "run.py")], cwd=ROOT,
                                 env=env, stdout=log, stderr=log)
            for _ in range(200):
                try:
                    if urlopen(base + "/health", timeout=1).status == 200:
                        return p
                except (URLError, TimeoutError):
                    pass
                if p.poll() is not None:
                    log.seek(0)
                    raise RuntimeError(log.read())
                time.sleep(0.1)
            p.terminate()
            p.wait(timeout=5)
            raise RuntimeError("Server startup timed out")

        def call(method, path, body=None, token=None, expected=200):
            headers = {"Content-Type": "application/json"}
            if token:
                headers["Authorization"] = "Bearer " + token
            req = Request(base + path, method=method, headers=headers,
                          data=None if body is None else json.dumps(body).encode())
            try:
                with urlopen(req, timeout=10) as r:
                    status, raw, content_type = r.status, r.read(), r.headers.get("Content-Type", "")
            except HTTPError as exc:
                status, raw, content_type = exc.code, exc.read(), exc.headers.get("Content-Type", "")
            assert status == expected, f"{method} {path}: expected {expected}, received {status}"
            return json.loads(raw) if "application/json" in content_type else raw.decode()

        try:
            proc = start()
            for route in ["/", "/signup", "/login", "/order", "/kitchen", "/admin", "/shop"]:
                check("SPA route " + route, '<div id="root">' in call("GET", route))
            call("GET", "/api/does-not-exist", expected=404)
            call("GET", "/assets/does-not-exist.js", expected=404)
            check("Missing API/asset paths return 404, not the SPA")
            call("GET", "/api/orders", expected=401)
            call("GET", "/api/kitchen/tickets", expected=401)
            check("Staff routes require authentication")

            def login(username):
                return call("POST", "/api/auth/login", {"username": username, "password": "counter123"})["access_token"]
            admin, server, manager = login("j.admin"), login("ana.reyes"), login("marcus.hale")
            check("Demo role logins")
            owner = call("POST", "/api/auth/signup", {"username": "smoke.owner", "full_name": "Smoke Owner",
                         "email": "smoke@example.com", "password": "SmokeExample123!"})
            call("POST", "/api/auth/signup", {"username": "smoke.owner", "full_name": "Duplicate",
                 "email": "smoke@example.com", "password": "SmokeExample123!"}, expected=400)
            check("Signup and duplicate-account handling")
            call("POST", "/api/auth/signup", {"username": "short", "full_name": "Short",
                 "email": "short@example.com", "password": "x"}, expected=422)
            menu = call("GET", "/api/menu/items")
            item = next(i for i in menu if i["track_stock"])
            iid, stock = item["id"], item["stock_qty"]
            call("POST", "/api/menu/items", {"name": "Invalid", "price": -1,
                 "category_id": item["category_id"]}, admin, expected=422)
            call("POST", "/api/menu/items", {"name": "Invalid", "price": 1,
                 "category_id": "missing"}, admin, expected=400)
            check("Input validation for passwords, prices, and categories")

            def new_order():
                return call("POST", "/api/orders", {"table_number": "Smoke table"}, server)["id"]
            oid = new_order()
            call("POST", f"/api/orders/{oid}/send-to-kitchen", token=server, expected=400)
            call("POST", f"/api/orders/{oid}/lines", {"menu_item_id": iid, "quantity": -1}, server, expected=422)
            order = call("POST", f"/api/orders/{oid}/lines", {"menu_item_id": iid, "quantity": 2}, server)
            check("Order totals", order["total"] == item["price"] * 2)
            check("Stock is not decremented at line-add", next(i for i in call("GET", "/api/menu/items") if i["id"]==iid)["stock_qty"] == stock)
            call("POST", f"/api/orders/{oid}/send-to-kitchen", token=server)
            check("Kitchen ticket appears", any(l["id"] == order["lines"][0]["id"] for l in call("GET", "/api/kitchen/tickets", token=admin)))
            settled = call("POST", f"/api/orders/{oid}/settle", token=server)
            check("Order settlement", settled["state"] == "settled")
            call("POST", f"/api/orders/{oid}/settle", token=server, expected=400)
            check("Stock decremented exactly once", next(i for i in call("GET", "/api/menu/items") if i["id"]==iid)["stock_qty"] == stock-2)
            check("Existing orders can be resumed", any(o["id"] == oid for o in call("GET", "/api/orders", token=admin)))

            blocked = new_order()
            call("POST", f"/api/orders/{blocked}/lines", {"menu_item_id": iid, "quantity": stock-2}, server)
            call("POST", f"/api/orders/{blocked}/lines", {"menu_item_id": iid, "quantity": 1}, server, expected=400)
            call("PATCH", f"/api/menu/items/{iid}", {"stock_qty": 1}, admin)
            call("POST", f"/api/orders/{blocked}/settle", token=server, expected=409)
            check("Insufficient-stock settlement rolls back", call("GET", f"/api/orders/{blocked}", token=server)["state"] == "open")
            call("PATCH", f"/api/menu/items/{iid}", {"stock_qty": stock-2}, admin)
            call("POST", f"/api/menu/items/{iid}/remove", token=admin)
            check("Removed items disappear from storefront", all(i["id"]!=iid for i in call("GET", "/api/storefront/menu")))
            check("Removed items remain visible to admin", any(i["id"]==iid and not i["active"] for i in call("GET", "/api/menu/items/all", token=admin)))
            call("POST", f"/api/menu/items/{iid}/restore", token=admin)

            open_void = new_order()
            check("Open void auto-approves", call("POST", f"/api/orders/{open_void}/void-request", {"reason": "Smoke test"}, server)["state"] == "voided")
            sent_void = new_order()
            call("POST", f"/api/orders/{sent_void}/lines", {"menu_item_id": iid}, server)
            call("POST", f"/api/orders/{sent_void}/send-to-kitchen", token=server)
            call("POST", f"/api/orders/{sent_void}/void-request", {"reason": "Smoke test"}, server)
            call("POST", f"/api/orders/{sent_void}/void-decide", {"approve": True}, server, expected=403)
            check("Sent void requires manager", call("POST", f"/api/orders/{sent_void}/void-decide", {"approve": True}, manager)["state"] == "voided")
            call("POST", f"/api/orders/{oid}/void-request", {"reason": "Smoke test"}, server)
            call("POST", f"/api/orders/{oid}/void-decide", {"approve": True}, manager, expected=403)
            check("Settled void requires admin", call("POST", f"/api/orders/{oid}/void-decide", {"approve": True}, admin)["state"] == "voided")

            async def live_checks():
                from websockets.asyncio.client import connect
                from websockets.exceptions import InvalidStatus
                uri = base.replace("http:", "ws:")
                try:
                    async with connect(uri + "/api/kitchen/ws"):
                        raise AssertionError("Anonymous WebSocket was accepted")
                except InvalidStatus as exc:
                    check("WebSocket requires authentication", exc.response.status_code == 403)
                async with connect(uri + "/api/kitchen/ws", subprotocols=["cutgrill", admin]) as ws, \
                           connect(uri + "/api/kitchen/ws/floor", subprotocols=["cutgrill", admin]) as floor:
                    online = await asyncio.to_thread(call, "POST", "/api/storefront/order", {
                        "customer_name": "Smoke pickup", "lines": [{"menu_item_id": iid, "quantity": 1}]})
                    msg = json.loads(await asyncio.wait_for(ws.recv(), 5))
                    await asyncio.wait_for(floor.recv(), 5)
                    check("Public checkout sends a live kitchen event", online["state"] == "sent" and msg["payload"]["order_id"] == online["id"])
                    line = online["lines"][0]
                    await asyncio.to_thread(call, "PATCH", f'/api/kitchen/tickets/{line["id"]}/status', {"status": "ready"}, admin)
                    check("Kitchen status broadcasts to other displays", json.loads(await asyncio.wait_for(ws.recv(), 5))["event"] == "ticket_status_changed")
                    check("Kitchen status broadcasts to floor", json.loads(await asyncio.wait_for(floor.recv(), 5))["event"] == "ticket_status_changed")
            asyncio.run(live_checks())

            with sqlite3.connect(Path(tmp) / "data/cutgrill.db") as db:
                db.execute("UPDATE users SET created_at=? WHERE id=?", ((datetime.utcnow()-timedelta(days=8)).isoformat(' '), owner["user_id"]))
            token = owner["access_token"]
            check("Expired trial status", call("GET", "/api/auth/trial-status", token=token)["expired"])
            call("POST", "/api/orders", {"table_number": "Blocked"}, token, expected=402)
            call("POST", "/api/auth/subscribe", token=token)
            call("POST", "/api/orders", {"table_number": "Unlocked"}, token)
            check("Trial lock and demo subscription unlock")
            proc.terminate()
            proc.wait(timeout=10)
            proc = start()
            check("Sessions survive restart with durable DATA_DIR", call("GET", "/api/auth/trial-status", token=admin)["subscribed"])
            check("Seed data remains idempotent", len(call("GET", "/api/menu/categories")) == 2)
            print(json.dumps({"passed": len(checks), "checks": checks}, indent=2))
        except Exception:
            log.flush()
            log.seek(0)
            print(log.read()[-5000:], file=sys.stderr)
            raise
        finally:
            if proc and proc.poll() is None:
                proc.terminate()
                try:
                    proc.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.wait()
            log.close()


if __name__ == "__main__":
    run()
