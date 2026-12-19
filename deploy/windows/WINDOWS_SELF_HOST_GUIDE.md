# STRIKEVECTOR — Windows Self-Hosting Guide

This package contains everything needed to run **STRIKEVECTOR** (Single-Player, Local 2P, and Online 2P WebSocket Multiplayer) on any Windows 10/11 or Windows Server machine using **Node.js**.

No build tools, TypeScript compiler, or database are required to play and host online rooms.

---

## 1. Quick Start (5 Minutes)

1. Install **Node.js 20 LTS or newer** from <https://nodejs.org/> (or let the installer fetch it via `winget`).
2. Extract the `strikevector-win` folder to a permanent location such as `C:\Games\strikevector`.
3. Open **PowerShell** inside that folder and run:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\install-windows.ps1
   ```
4. Double-click **`start-server.bat`** (or run `npm start`).
5. Open a browser to **`http://localhost:3000`** (or `http://<your-lan-ip>:3000` for friends on the same network).

---

## 2. Hosting Publicly / Over the Internet (HTTPS + WSS)

For outside testing with friends across the internet, you can expose port `3000` or place a lightweight reverse proxy in front of Node.js for automatic **HTTPS** and **WSS** (encrypted WebSockets):

### Option A: Auto-Start + Windows Firewall (LAN / Port-Forward)
Run PowerShell as **Administrator** in the game directory:
```powershell
powershell -ExecutionPolicy Bypass -File .\install-windows.ps1 -Port 3000 -OpenFirewall -RegisterAutoStart
```
- Creates an inbound TCP firewall rule for port `3000`.
- Registers a `STRIKEVECTOR-WebServer` Windows Scheduled Task that starts automatically on system boot and restarts if interrupted.
- Forward external TCP port `3000` on your router to this Windows PC if you want friends to connect directly via `http://<YOUR_PUBLIC_IP>:3000`.

### Option B: Caddy Reverse Proxy (Recommended for Custom Domain + Free HTTPS)
[Caddy](https://caddyserver.com/) automatically handles Let's Encrypt TLS certificates and proxies both HTTP and `/ws/multiplayer` WebSockets with a 3-line `Caddyfile`:

```caddyfile
play.yourdomain.com {
    reverse_proxy 127.0.0.1:3000
}
```

Wait 5 seconds for Caddy to issue your TLS certificate, then share `https://play.yourdomain.com` with testers.

### Option C: Quick Outside Testing Without Router Port Forwarding
Use **Cloudflare Tunnel** (`cloudflared tunnel --url http://localhost:3000`) to generate a temporary encrypted public URL with full WebSocket support (`wss://.../ws/multiplayer`) without opening ports on your router.

---

## 3. Health & Room Endpoints

- `GET /api/health` — Returns `{ ok, databaseConfigured, activeRooms }` for uptime monitors or reverse-proxy health checks.
- `GET /api/rooms` — Lists active open public multiplayer rooms.
- `WS /ws/multiplayer` — 60Hz real-time WebSocket multiplayer endpoint.

---

## 4. Optional: Global PostgreSQL Leaderboards

Out of the box, STRIKEVECTOR runs cleanly with **Local Records (`localStorage`)** and **Online Multiplayer** without any database.

If you also want shared persistent global leaderboards on your Windows server:
1. Follow **`POSTGRESQL_SETUP.txt`** (included in this folder) to install PostgreSQL, create the `strikevector` database, and run the required `CREATE TABLE` SQL.
2. Edit `.env` and fill in:
   ```env
   SQL_HOST=127.0.0.1
   SQL_PORT=5432
   SQL_USER=strikevector_app
   SQL_PASSWORD=your_password
   SQL_DB_NAME=strikevector
   ```
3. Restart the server (`start-server.bat` or `Restart-ScheduledTask -TaskName STRIKEVECTOR-WebServer`).

---

## 5. Uninstalling Background Service & Firewall Rule

Run PowerShell as **Administrator**:
```powershell
powershell -ExecutionPolicy Bypass -File .\uninstall-windows.ps1 -Port 3000
```
