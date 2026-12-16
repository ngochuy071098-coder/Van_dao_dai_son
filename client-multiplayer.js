const API_URL = "https://van-dao.onrender.com";

let mpToken = localStorage.getItem("vd_token") || "";
let mpSelf = null;
let mpSocket = null;
let mpPlayers = [];
let mpAuthBusy = false;

const mpMountainNames = [
  "Thanh Phong Tiên Sơn",
  "Linh Vân Đỉnh",
  "Huyền Băng Thần Sơn",
  "Tử Tiêu Chiến Phong",
  "Cửu Thiên Nhật Nguyệt Sơn",
  "Vạn Đạo Ngân Hà Sơn",
  "Hỗn Độn Thánh Hoàng Đỉnh"
];

function mpSyncGlobals() {
  window.mpSelf = mpSelf;
  window.mpSocket = mpSocket;
  window.mpPlayers = mpPlayers;
  window.dispatchEvent(new CustomEvent("mp:playersUpdated", { detail: mpPlayers }));
}

function mpEnsureUI() {
  if (document.getElementById("mpPanel")) return;

  const panel = document.createElement("section");
  panel.id = "mpPanel";
  panel.innerHTML = `
    <div class="mp-box">
      <h2>🌐 Vạn Đạo Đại Sơn – Trực Tuyến <small id="mpCount">0/7</small></h2>
      <div id="mpAuth">
        <input id="mpUsername" placeholder="Tên đăng nhập (3–24 ký tự)" maxlength="24" autocomplete="username">
        <input id="mpDisplayName" placeholder="Tên nhân vật (khi đăng ký)" maxlength="24">
        <input id="mpPassword" type="password" placeholder="Mật khẩu (8–72 ký tự)" maxlength="72" autocomplete="current-password">
        <button id="mpRegister" type="button">Tạo tài khoản</button>
        <button id="mpLogin" type="button">Đăng nhập</button>
      </div>
      <div id="mpLogged" hidden>
        <p id="mpStatus"></p>
        <button id="mpLogout" type="button">Đăng xuất</button>
      </div>
      <h3>Tu sĩ đang hiện diện</h3>
      <div id="mpPlayers"></div>
      <div class="mp-move">
        <select id="mpMountain"></select>
        <button id="mpMove" type="button">Di chuyển đến linh sơn</button>
      </div>
      <h3>📜 Truyền âm toàn giới</h3>
      <div id="mpChatLog" aria-live="polite"></div>
      <div class="mp-chat-send">
        <input id="mpChatInput" maxlength="240" placeholder="Nhập lời truyền âm...">
        <button id="mpSend" type="button">Gửi</button>
      </div>
      <p id="mpMessage" role="status"></p>
    </div>`;

  const style = document.createElement("style");
  style.textContent = `
    #mpPanel{margin:28px auto;padding:14px;max-width:1000px;color:#f8e8bd;position:relative;z-index:20}
    .mp-box{padding:20px;border:1px solid #94733d;border-radius:16px;background:#100e20}
    .mp-box input,.mp-box select{padding:10px;margin:4px;border-radius:8px;border:1px solid #79633f;background:#211b31;color:#fff;max-width:100%}
    .mp-box button{padding:10px 14px;margin:4px;border:1px solid #c9a75b;border-radius:9px;background:#47351c;color:#ffe9ad;cursor:pointer}
    .mp-box button:disabled{opacity:.55;cursor:not-allowed}
    #mpPlayers{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px}
    .mp-player{padding:10px;border:1px solid #665536;border-radius:10px;background:#211a30}
    .mp-player strong{display:block;color:#ffe5a0}
    .mp-player small{color:#b8c5e9;display:block;margin:4px 0}
    #mpChatLog{height:160px;overflow:auto;padding:10px;background:#080814;border-radius:9px}
    .mp-chat-line{margin:5px 0;overflow-wrap:anywhere}
    .mp-chat-line b{color:#eacb78}
    #mpMessage{color:#ffe18a;min-height:20px;margin-top:8px}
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

function mpSetAuthLoading(loading) {
  mpAuthBusy = loading;
  const regBtn = document.getElementById("mpRegister");
  const logBtn = document.getElementById("mpLogin");
  if (regBtn) regBtn.disabled = loading;
  if (logBtn) logBtn.disabled = loading;
}

async function mpParseResponse(response) {
  const rawText = await response.text();
  let data = null;
  try {
    data = rawText ? JSON.parse(rawText) : null;
  } catch {
    data = null;
  }
  return { data, rawText };
}

async function mpAuth(mode) {
  if (mpAuthBusy) return;

  const username = document.getElementById("mpUsername").value.trim();
  const password = document.getElementById("mpPassword").value;
  const displayName = document.getElementById("mpDisplayName").value.trim();

  if (username.length < 3 || username.length > 24) {
    return mpNotice("Tên đăng nhập phải từ 3 đến 24 ký tự.");
  }
  if (password.length < 8 || password.length > 72) {
    return mpNotice("Mật khẩu phải từ 8 đến 72 ký tự.");
  }
  if (mode === "register" && displayName.length > 24) {
    return mpNotice("Tên nhân vật tối đa 24 ký tự.");
  }

  mpSetAuthLoading(true);
  mpNotice(mode === "register" ? "Đang tạo tài khoản..." : "Đang đăng nhập...");

  try {
    const response = await fetch(`${API_URL}/api/auth/${mode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password, displayName })
    });

    const { data, rawText } = await mpParseResponse(response);

    if (!response.ok) {
      if (response.status === 429) {
        throw new Error("Bạn thao tác quá nhanh, hãy đợi 1–2 phút rồi thử lại.");
      }
      const msg =
        data?.error ||
        data?.message ||
        (rawText && !rawText.startsWith("<") ? rawText : "") ||
        `Máy chủ báo lỗi (HTTP ${response.status}).`;
      throw new Error(msg);
    }

    if (!data?.token || !data?.player) {
      throw new Error("Phản hồi từ máy chủ không hợp lệ.");
    }

    mpToken = data.token;
    localStorage.setItem("vd_token", mpToken);
    mpSelf = data.player;
    mpSyncGlobals();
    mpConnect();
  } catch (err) {
    mpNotice(err.message || "Không thể kết nối tới máy chủ.");
  } finally {
    mpSetAuthLoading(false);
  }
}

function mpConnect() {
  if (!window.io) {
    return mpNotice("Không tải được Socket.IO. Kiểm tra lại thẻ script socket.io trong index.html.");
  }
  if (mpSocket) mpSocket.disconnect();

  mpSocket = io(API_URL, {
    auth: { token: mpToken },
    transports: ["websocket", "polling"]
  });
  mpSyncGlobals();

  mpSocket.on("connect", () => {
    document.getElementById("mpAuth").hidden = true;
    document.getElementById("mpLogged").hidden = false;
    document.getElementById("mpStatus").textContent =
      `Đang đăng nhập: ${mpSelf.name} – ${mpSelf.realm}`;
    mpNotice("Đã kết nối thế giới tu tiên.");
  });

  mpSocket.on("connect_error", err => {
    mpNotice(`Lỗi kết nối Socket: ${err.message}`);
  });

  mpSocket.on("world:rejected", data => {
    mpNotice(data?.message || "Thế giới đã đầy (7/7 tu sĩ).");
  });

  mpSocket.on("world:welcome", data => {
    mpSelf = data.self;
    const select = document.getElementById("mpMountain");
    if (select && mpSelf?.mountain !== undefined) {
      select.value = String(mpSelf.mountain);
    }
    mpRenderPlayers(data.players);
  });

  mpSocket.on("world:players", mpRenderPlayers);

  mpSocket.on("player:moved", player => {
    const i = mpPlayers.findIndex(p => p.id === player.id);
    if (i >= 0) mpPlayers[i] = player;
    else mpPlayers.push(player);
    if (mpSelf && player.id === mpSelf.id) {
      mpSelf = player;
    }
    mpRenderPlayers(mpPlayers);
  });

  mpSocket.on("world:chat", mpAppendChat);
  mpSocket.on("player:action", mpShowAction);

  mpSocket.on("disconnect", () => {
    if (mpToken) {
      mpNotice("Mất kết nối. Hệ thống đang thử kết nối lại...");
    }
  });
}

function mpRenderPlayers(players) {
  mpPlayers = Array.isArray(players) ? players : [];
  const countEl = document.getElementById("mpCount");
  if (countEl) countEl.textContent = `${mpPlayers.length}/7`;

  const box = document.getElementById("mpPlayers");
  if (!box) return;
  box.replaceChildren();

  mpPlayers.forEach(p => {
    const card = document.createElement("div");
    card.className = "mp-player";

    const name = document.createElement("strong");
    name.textContent = `${p.avatar || "🧘"} ${p.name}`;

    const info = document.createElement("small");
    const mName = mpMountainNames[Number(p.mountain)] || "Thanh Phong Tiên Sơn";
    info.textContent = `${p.realm} · Cấp ${p.level} · ${mName}`;

    const greet = document.createElement("button");
    greet.type = "button";
    greet.textContent = "Chào hỏi";
    greet.onclick = () =>
      mpSocket?.emit("player:action", { action: "greet", targetId: p.id });

    card.append(name, info, greet);
    box.appendChild(card);
  });

  mpRenderOnMountains();
  mpSyncGlobals();
}

function mpRenderOnMountains() {
  const mountains = document.querySelectorAll(".mountain");
  if (mountains.length < 7) return;

  mountains.forEach((mountain, index) => {
    mountain.querySelectorAll(".mp-live-avatar").forEach(el => el.remove());
    mpPlayers
      .filter(p => Number(p.mountain) === index)
      .forEach(p => {
        const tag = document.createElement("div");
        tag.className = "mp-live-avatar";
        tag.style.cssText =
          "position:absolute;z-index:30;left:50%;top:12%;transform:translateX(-50%);text-align:center;min-width:110px;pointer-events:auto;color:#ffe7a0;text-shadow:0 0 8px #d5a8ff";

        const label = document.createElement("div");
        label.style.cssText =
          "background:#100d20ef;border:1px solid #c9a75b;border-radius:8px;padding:4px;font-size:11px";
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
  if (!log) return;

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
  const text =
    {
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

async function mpRestoreSession() {
  if (!mpToken) return;
  try {
    const response = await fetch(`${API_URL}/api/me`, {
      headers: { Authorization: `Bearer ${mpToken}` }
    });
    const { data } = await mpParseResponse(response);
    if (!response.ok || !data?.player) throw new Error();
    mpSelf = data.player;
    mpSyncGlobals();
    mpConnect();
  } catch {
    localStorage.removeItem("vd_token");
    mpToken = "";
    mpSelf = null;
    mpSyncGlobals();
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    mpEnsureUI();
    mpRestoreSession();
  });
} else {
  mpEnsureUI();
  mpRestoreSession();
}
