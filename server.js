{
  "name": "van-dao-multiplayer-server",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "start": "node server.js",
    "dev": "node --watch server.js"
  },
  "engines": {
    "node": ">=20"
  },
  "dependencies": {
    "bcryptjs": "^2.4.3",
    "cors": "^2.8.5",
    "express": "^5.1.0",
    "express-rate-limit": "^8.1.0",
    "helmet": "^8.1.0",
    "jsonwebtoken": "^9.0.2",
    "pg": "^8.16.3",
    "socket.io": "^4.8.1"
  }
}
```[cite: 7]

---

### 2. `server.js`
```javascript
import express from "express";
import http from "node:http";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pg from "pg";
import { Server } from "socket.io";

const { Pool } = pg;
const PORT = Number(process.env.PORT || 10000);
const DATABASE_URL = process.env.DATABASE_URL;
const JWT_SECRET = process.env.JWT_SECRET;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN;

if (!DATABASE_URL) throw new Error("Missing DATABASE_URL environment variable");
if (!JWT_SECRET || JWT_SECRET.length < 32) throw new Error("Set JWT_SECRET to a random string of at least 32 characters");
if (!FRONTEND_ORIGIN) throw new Error("Set FRONTEND_ORIGIN to the exact Render Static Site URL");

const allowedOrigins = FRONTEND_ORIGIN.split(",").map(x => x.trim()).filter(Boolean);
const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : false
});

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: allowedOrigins, methods: ["GET", "POST"] },
  transports: ["websocket", "polling"]
});

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: "20kb" }));
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 }));

const MOUNTAINS = [
  "Phàm Sơn", "Kim Vân Sơn", "Huyền Thiên Sơn", "Tử Tiêu Sơn",
  "Cửu Thiên Sơn", "Vạn Đạo Sơn", "Hỗn Độn Thánh Sơn"
];

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS players (
      id BIGSERIAL PRIMARY KEY,
      username VARCHAR(24) UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      display_name VARCHAR(32) NOT NULL,
      realm VARCHAR(48) NOT NULL DEFAULT 'Phàm nhân',
      level INTEGER NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 999),
      mountain SMALLINT NOT NULL DEFAULT 0 CHECK (mountain BETWEEN 0 AND 6),
      avatar VARCHAR(16) NOT NULL DEFAULT '🧘',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

function signToken(player) {
  return jwt.sign({ id: String(player.id), username: player.username }, JWT_SECRET, { expiresIn: "7d" });
}
function publicPlayer(row) {
  return {
    id: String(row.id),
    username: row.username,
    name: row.display_name,
    realm: row.realm,
    level: row.level,
    mountain: row.mountain,
    avatar: row.avatar
  };
}
function authMiddleware(req, res, next) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  try {
    req.auth = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn." });
  }
}

app.get("/health", (_req, res) => res.json({ ok: true, game: "Van Dao Dai Son", maxPlayers: 7 }));
app.post("/api/auth/register", async (req, res) => {
  try {
    const username = String(req.body.username || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const displayName = String(req.body.displayName || "").trim();
    if (!/^[a-z0-9_]{3,24}$/.test(username)) return res.status(400).json({ error: "Tên đăng nhập phải dài 3–24 ký tự, chỉ gồm chữ thường, số và dấu _." });
    if (password.length < 8 || password.length > 72) return res.status(400).json({ error: "Mật khẩu phải từ 8 đến 72 ký tự." });
    if (displayName.length < 2 || displayName.length > 24) return res.status(400).json({ error: "Tên nhân vật phải dài 2–24 ký tự." });
    const hash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      "INSERT INTO players(username,password_hash,display_name) VALUES($1,$2,$3) RETURNING *",
      [username, hash, displayName]
    );
    const player = publicPlayer(result.rows[0]);
    res.status(201).json({ token: signToken(result.rows[0]), player });
  } catch (err) {
    if (err.code === "23505") return res.status(409).json({ error: "Tên đăng nhập đã tồn tại." });
    console.error(err);
    res.status(500).json({ error: "Không thể tạo tài khoản lúc này." });
  }
});
app.post("/api/auth/login", async (req, res) => {
  try {
    const username = String(req.body.username || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const result = await pool.query("SELECT * FROM players WHERE username=$1", [username]);
    const row = result.rows[0];
    if (!row || !(await bcrypt.compare(password, row.password_hash))) {
      return res.status(401).json({ error: "Tên đăng nhập hoặc mật khẩu không đúng." });
    }
    res.json({ token: signToken(row), player: publicPlayer(row) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Không thể đăng nhập lúc này." });
  }
});
app.get("/api/me", authMiddleware, async (req, res) => {
  const result = await pool.query("SELECT * FROM players WHERE id=$1", [req.auth.id]);
  if (!result.rows[0]) return res.status(404).json({ error: "Không tìm thấy nhân vật." });
  res.json({ player: publicPlayer(result.rows[0]) });
});

const online = new Map();
const activeAccounts = new Map();

function broadcastOnline() {
  io.emit("world:players", [...online.values()]);
}
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    const decoded = jwt.verify(token, JWT_SECRET);
    const result = await pool.query("SELECT * FROM players WHERE id=$1", [decoded.id]);
    if (!result.rows[0]) return next(new Error("Không tìm thấy nhân vật."));
    socket.player = publicPlayer(result.rows[0]);
    next();
  } catch {
    next(new Error("Phiên đăng nhập không hợp lệ. Hãy đăng nhập lại."));
  }
});
io.on("connection", socket => {
  const player = socket.player;

  if (online.size >= 7 || activeAccounts.has(player.id)) {
    socket.emit("world:rejected", {
      message: activeAccounts.has(player.id)
        ? "Tài khoản này đang đăng nhập ở một thiết bị khác."
        : "Thế giới đã đủ 7/7 tu sĩ. Hãy thử lại khi có người rời đi."
    });
    socket.disconnect(true);
    return;
  }

  online.set(socket.id, player);
  activeAccounts.set(player.id, socket.id);
  socket.emit("world:welcome", { self: player, players: [...online.values()], maxPlayers: 7 });
  broadcastOnline();

  socket.on("player:move", async data => {
    const mountain = Number(data?.mountain);
    if (!Number.isInteger(mountain) || mountain < 0 || mountain > 6) return;
    try {
      const result = await pool.query(
        "UPDATE players SET mountain=$1, updated_at=NOW() WHERE id=$2 RETURNING *",
        [mountain, player.id]
      );
      const updated = publicPlayer(result.rows[0]);
      socket.player = updated;
      online.set(socket.id, updated);
      io.emit("player:moved", updated);
    } catch (err) { console.error(err); }
  });

  let lastChatAt = 0;
  socket.on("world:chat", data => {
    const now = Date.now();
    if (now - lastChatAt < 1200) return;
    lastChatAt = now;
    const message = String(data?.message || "").trim().slice(0, 240);
    if (!message) return;
    io.emit("world:chat", {
      id: `${socket.id}-${Date.now()}`,
      playerId: player.id,
      name: socket.player.name,
      mountain: socket.player.mountain,
      message,
      time: new Date().toISOString()
    });
  });

  socket.on("player:action", data => {
    const allowed = new Set(["greet", "meditate", "congratulate", "challenge"]);
    const action = String(data?.action || "");
    if (!allowed.has(action)) return;
    const targetId = String(data?.targetId || "");
    if (action === "challenge" && (!targetId || ![...online.values()].some(p => p.id === targetId))) return;
    io.emit("player:action", {
      fromId: socket.player.id,
      fromName: socket.player.name,
      targetId,
      action,
      time: new Date().toISOString()
    });
  });

  socket.on("disconnect", () => {
    online.delete(socket.id);
    if (activeAccounts.get(player.id) === socket.id) activeAccounts.delete(player.id);
    broadcastOnline();
  });
});

const frontendPath = FRONTEND_ORIGIN;
server.listen(PORT, "0.0.0.0", async () => {
  try {
    await initDb();
    console.log(`Multiplayer server listening on ${PORT}; frontend: ${frontendPath}`);
  } catch (err) {
    console.error("Database initialization failed:", err);
    process.exit(1);
  }
});
```[cite: 9]

---

### 3. `client-multiplayer.js`
```javascript
const API_URL = "https://THAY-TEN-WEB-SERVICE.onrender.com";

let mpToken = localStorage.getItem("vd_token") || "";
let mpSelf = null;
let mpSocket = null;
let mpPlayers = [];
let mpMountainNames = [
  "Phàm Sơn", "Kim Vân Sơn", "Huyền Thiên Sơn", "Tử Tiêu Sơn",
  "Cửu Thiên Sơn", "Vạn Đạo Sơn", "Hỗn Độn Thánh Sơn"
];

function mpEnsureUI() {
  if (document.getElementById("mpPanel")) return;
  const panel = document.createElement("section");
  panel.id = "mpPanel";
  panel.innerHTML = `
    <div class="mp-box">
      <h2>🌐 Vạn Đạo Đại Sơn – Trực Tuyến <small id="mpCount">0/7</small></h2>
      <div id="mpAuth">
        <input id="mpUsername" placeholder="Tên đăng nhập (3–24 ký tự)" maxlength="24">
        <input id="mpDisplayName" placeholder="Tên nhân vật (khi đăng ký)" maxlength="24">
        <input id="mpPassword" type="password" placeholder="Mật khẩu (ít nhất 8 ký tự)">
        <button id="mpRegister">Tạo tài khoản</button>
        <button id="mpLogin">Đăng nhập</button>
      </div>
      <div id="mpLogged" hidden>
        <p id="mpStatus"></p>
        <button id="mpLogout">Đăng xuất</button>
      </div>
      <h3>Tu sĩ đang hiện diện</h3>
      <div id="mpPlayers"></div>
      <div class="mp-move">
        <select id="mpMountain"></select>
        <button id="mpMove">Di chuyển đến linh sơn</button>
      </div>
      <h3>📜 Truyền âm toàn giới</h3>
      <div id="mpChatLog" aria-live="polite"></div>
      <div class="mp-chat-send">
        <input id="mpChatInput" maxlength="240" placeholder="Nhập lời truyền âm...">
        <button id="mpSend">Gửi</button>
      </div>
      <p id="mpMessage" role="status"></p>
    </div>`;
  const style = document.createElement("style");
  style.textContent = `
    #mpPanel{margin:28px auto;padding:14px;max-width:1000px;color:#f8e8bd}
    .mp-box{padding:20px;border:1px solid #94733d;border-radius:16px;background:#100e20}
    .mp-box input,.mp-box select{padding:10px;margin:4px;border-radius:8px;border:1px solid #79633f;background:#211b31;color:white;max-width:100%}
    .mp-box button{padding:10px 14px;margin:4px;border:1px solid #c9a75b;border-radius:9px;background:#47351c;color:#ffe9ad;cursor:pointer}
    #mpPlayers{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px}
    .mp-player{padding:10px;border:1px solid #665536;border-radius:10px;background:#211a30}
    .mp-player strong{display:block;color:#ffe5a0}.mp-player small{color:#b8c5e9}
    #mpChatLog{height:160px;overflow:auto;padding:10px;background:#080814;border-radius:9px}
    .mp-chat-line{margin:5px 0;overflow-wrap:anywhere}.mp-chat-line b{color:#eacb78}
    #mpMessage{color:#ffe18a;min-height:20px}
    .mp-move,.mp-chat-send{display:flex;flex-wrap:wrap;align-items:center;margin:10px 0}
    @media(max-width:600px){.mp-box{padding:12px}.mp-box input{width:100%;box-sizing:border-box}}
  `;
  document.head.appendChild(style);
  const mount = document.querySelector("main") || document.body;
  mount.appendChild(panel);

  const select = document.getElementById("mpMountain");
  mpMountainNames.forEach((name, i) => {
    const option = document.createElement("option");
    option.value = String(i);
    option.textContent = name;
    select.appendChild(option);
  });

  document.getElementById("mpRegister").onclick = () => mpAuth("register");
  document.getElementById("mpLogin").onclick = () => mpAuth("login");
  document.getElementById("mpLogout").onclick = mpLogout;
  document.getElementById("mpMove").onclick = () => {
    if (!mpSocket?.connected) return mpNotice("Hãy đăng nhập và kết nối trước.");
    mpSocket.emit("player:move", { mountain: Number(select.value) });
  };
  document.getElementById("mpSend").onclick = mpSendChat;
  document.getElementById("mpChatInput").addEventListener("keydown", e => {
    if (e.key === "Enter") mpSendChat();
  });
}

function mpNotice(message) {
  const el = document.getElementById("mpMessage");
  if (el) el.textContent = message;
}
async function mpAuth(mode) {
  const username = document.getElementById("mpUsername").value.trim();
  const password = document.getElementById("mpPassword").value;
  const displayName = document.getElementById("mpDisplayName").value.trim();
  try {
    const response = await fetch(`${API_URL}/api/auth/${mode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password, displayName })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Không thể đăng nhập.");
    mpToken = data.token;
    localStorage.setItem("vd_token", mpToken);
    mpSelf = data.player;
    mpConnect();
  } catch (err) { mpNotice(err.message); }
}
function mpConnect() {
  if (!window.io) return mpNotice("Không tải được Socket.IO. Hãy kiểm tra kết nối mạng.");
  if (mpSocket) mpSocket.disconnect();
  mpSocket = io(API_URL, { auth: { token: mpToken }, transports: ["websocket", "polling"] });
  mpSocket.on("connect", () => {
    document.getElementById("mpAuth").hidden = true;
    document.getElementById("mpLogged").hidden = false;
    document.getElementById("mpStatus").textContent = `Đang đăng nhập: ${mpSelf.name} – ${mpSelf.realm}`;
    mpNotice("Đã kết nối thế giới tu tiên.");
  });
  mpSocket.on("connect_error", err => mpNotice(err.message));
  mpSocket.on("world:rejected", data => mpNotice(data.message));
  mpSocket.on("world:welcome", data => {
    mpSelf = data.self;
    mpRenderPlayers(data.players);
  });
  mpSocket.on("world:players", mpRenderPlayers);
  mpSocket.on("player:moved", player => {
    const i = mpPlayers.findIndex(p => p.id === player.id);
    if (i >= 0) mpPlayers[i] = player; else mpPlayers.push(player);
    mpRenderPlayers(mpPlayers);
  });
  mpSocket.on("world:chat", mpAppendChat);
  mpSocket.on("player:action", mpShowAction);
  mpSocket.on("disconnect", () => {
    if (mpToken) mpNotice("Mất kết nối. Hãy đăng nhập lại nếu chưa tự kết nối.");
  });
}
function mpRenderPlayers(players) {
  mpPlayers = Array.isArray(players) ? players : [];
  document.getElementById("mpCount").textContent = `${mpPlayers.length}/7`;
  const box = document.getElementById("mpPlayers");
  box.replaceChildren();
  mpPlayers.forEach(p => {
    const card = document.createElement("div");
    card.className = "mp-player";
    const name = document.createElement("strong");
    name.textContent = `${p.avatar || "🧘"} ${p.name}`;
    const info = document.createElement("small");
    info.textContent = `${p.realm} · Cấp ${p.level} · ${mpMountainNames[p.mountain]}`;
    const greet = document.createElement("button");
    greet.textContent = "Chào hỏi";
    greet.onclick = () => mpSocket?.emit("player:action", { action: "greet", targetId: p.id });
    card.append(name, info, greet);
    box.appendChild(card);
  });
  mpRenderOnMountains();
}
function mpRenderOnMountains() {
  const mountains = document.querySelectorAll(".mountain");
  if (mountains.length < 7) return;
  mountains.forEach((mountain, index) => {
    mountain.querySelectorAll(".mp-live-avatar").forEach(el => el.remove());
    mpPlayers.filter(p => Number(p.mountain) === index).forEach(p => {
      const tag = document.createElement("div");
      tag.className = "mp-live-avatar";
      tag.style.cssText = "position:absolute;z-index:30;left:50%;top:12%;transform:translateX(-50%);text-align:center;min-width:110px;pointer-events:auto;color:#ffe7a0;text-shadow:0 0 8px #d5a8ff";
      const label = document.createElement("div");
      label.style.cssText = "background:#100d20eF;border:1px solid #c9a75b;border-radius:8px;padding:4px;font-size:11px";
      label.textContent = `${p.name} · ${p.realm}`;
      const avatar = document.createElement("div");
      avatar.style.cssText = "font-size:36px;filter:drop-shadow(0 0 10px #d6baff)";
      avatar.textContent = p.avatar || "🧘";
      tag.append(label, avatar);
      mountain.appendChild(tag);
    });
  });
}
function mpSendChat() {
  const input = document.getElementById("mpChatInput");
  const message = input.value.trim();
  if (!message) return;
  if (!mpSocket?.connected) return mpNotice("Chưa kết nối thế giới.");
  mpSocket.emit("world:chat", { message });
  input.value = "";
}
function mpAppendChat(data) {
  const log = document.getElementById("mpChatLog");
  const line = document.createElement("div");
  line.className = "mp-chat-line";
  const who = document.createElement("b");
  who.textContent = `${data.name}: `;
  const msg = document.createElement("span");
  msg.textContent = data.message;
  line.append(who, msg);
  log.appendChild(line);
  log.scrollTop = log.scrollHeight;
}
function mpShowAction(data) {
  const text = {
    greet: "đã gửi lời chào",
    meditate: "đang nhập định",
    congratulate: "chúc mừng đột phá",
    challenge: "đã gửi lời thách đấu"
  }[data.action] || "vừa tương tác";
  mpAppendChat({ name: "Hệ thống", message: `${data.fromName} ${text}.` });
}
function mpLogout() {
  if (mpSocket) mpSocket.disconnect();
  mpSocket = null;
  mpToken = "";
  mpSelf = null;
  localStorage.removeItem("vd_token");
  document.getElementById("mpAuth").hidden = false;
  document.getElementById("mpLogged").hidden = true;
  mpRenderPlayers([]);
  mpNotice("Đã đăng xuất.");
}
document.addEventListener("DOMContentLoaded", () => {
  mpEnsureUI();
  if (mpToken) {
    fetch(`${API_URL}/api/me`, { headers: { Authorization: `Bearer ${mpToken}` } })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(data => { mpSelf = data.player; mpConnect(); })
      .catch(() => { localStorage.removeItem("vd_token"); mpToken = ""; });
  }
});
```[cite: 6]

---

### Hai dòng dán vào cuối `index.html` (ngay trước `</body>`)
```html
<script src="https://cdn.socket.io/4.8.1/socket.io.min.js"></script>
<script src="./client-multiplayer.js"></script>
```[cite: 8]

Dán xong `package.json` và `server.js` rồi báo mình để qua bước tạo PostgreSQL và Web Service trên Render nhé[cite: 7, 8, 9].
