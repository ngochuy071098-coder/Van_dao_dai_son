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
    if (!/^[a-z0-9_]{3,24}$/.test(username)) {
      return res.status(400).json({ error: "Tên đăng nhập phải dài 3–24 ký tự, chỉ gồm chữ thường, số và dấu _." });
    }
    if (password.length < 8 || password.length > 72) {
      return res.status(400).json({ error: "Mật khẩu phải từ 8 đến 72 ký tự." });
    }
    if (displayName.length < 2 || displayName.length > 24) {
      return res.status(400).json({ error: "Tên nhân vật phải dài 2–24 ký tự." });
    }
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
    } catch (err) {
      console.error(err);
    }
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

server.listen(PORT, "0.0.0.0", async () => {
  try {
    await initDb();
    console.log(`Multiplayer server listening on ${PORT}; frontend: ${FRONTEND_ORIGIN}`);
  } catch (err) {
    console.error("Database initialization failed:", err);
    process.exit(1);
  }
});
