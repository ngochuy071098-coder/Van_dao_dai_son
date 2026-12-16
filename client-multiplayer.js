JavaScript
const API_URL = "https://van-dao.onrender.com";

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

### 2. Đoạn dán vào cuối `index.html` (ngay trước `</body>`)
Vì mình không có nội dung đầy đủ `index.html` gốc của bạn nên bạn giữ nguyên toàn bộ code cũ của `index.html`, chỉ dán 2 dòng này vào ngay trước `</body>`[cite: 8]:

```html
<script src="https://cdn.socket.io/4.8.1/socket.io.min.js"></script>
<script src="./client-multiplayer.js"></script>
</body>
```[cite: 8]

*(Nếu bạn muốn mình chèn thẳng 2 dòng này vào file `index.html` cũ của bạn thì dán
