# OPSEC-Hub Proxy Backend Starter (`opsec-proxy-server`)

A lightweight, **zero-dependency Node.js 18+** backend starter that pairs with the **In-Site Web Browser → Proxy Backend** mode inside `opsec-hub-v3.html`.

## Run locally
```bash
node server.js
# Optional password protection:
PROXY_KEY=my-secret-key node server.js
```
Then open `http://localhost:3000/health` to confirm it's running.

## Deploy free on Render (Blueprint or Web Service)
1. Push the contents of `opsec-proxy-server/` to a new GitHub repo (e.g. `opsec-proxy-server`).
2. Go to [render.com](https://render.com) → **New +** → **Web Service** (or **Blueprint** to auto-read `render.yaml`).
3. Connect your repo, pick **Free** plan, **Build command:** `npm install`, **Start command:** `npm start`.
4. Set environment variable **`PROXY_KEY`** to a secret passphrase (recommended so strangers can't abuse your free server and get it suspended!).
5. Copy your Render URL (e.g. `https://opsec-hub-proxy.onrender.com`).
6. Open your **OPSEC-Hub** site → **🌐 Browser** → **Proxy Backend**, paste the URL + `PROXY_KEY`, click **💾 Save**, then **⚡ Wake / Ping**.

> Free Render web services sleep after ~15 minutes of inactivity and take ~30–60 seconds to wake up. Outbound bandwidth is limited on free plans (5 GB/month).

## Honest compatibility notes
- **Works best on:** Wikipedia/wikis, documentation, news/articles, basic HTML5 pages & simpler apps.
- **Limited / won't work well on:**
  - **Roblox:** requires the native Roblox app/client and blocks web proxy logins.
  - **TikTok:** feed/login heavily uses bot protection & blocks cloud datacenter IPs (use **Embed Mode** for single video links).
  - **YouTube:** individual video links work great right inside **Embed Mode** (without needing a proxy or burning proxy bandwidth!).
  - **Eaglercraft:** best run in **Embed Mode** via an iframe-friendly mirror or locally inside the hub's Code Runner.
- **Advanced proxy note:** This starter does basic HTML/CSS rewriting and strips iframe-blocking headers. If you later want a full Service-Worker rewriter (like Ultraviolet or Scramjet), deploy that engine on a Node host and follow its host ToS carefully.

## Privacy & safety
- Do **not** type real passwords, banking credentials, or sensitive personal info into any web proxy.
- Always follow your host's Terms of Service and your network's acceptable-use policy.
