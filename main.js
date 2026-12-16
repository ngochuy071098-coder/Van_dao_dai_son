import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

// Dữ liệu 7 ngọn Tiên Sơn + 7 bộ Tiên Y
const peaksData = [
  {
    index: 0,
    mountainName: "Thanh Phong Tiên Sơn",
    rank: "Nhất Phẩm · Phàm Nhân / Luyện Khí",
    outfitName: "Thanh Y (Phàm phẩm)",
    cloudColor: "#b8a18a",
    mountainDark: "#242026",
    mountainLight: "#544842",
    snowColor: "#d6d2cc",
    height: 4.8,
    pavilionColor: "#8c775f",
    desc: "Ngọn núi đầu tiên gió nhẹ mây lững lờ, thích hợp đả thông kinh mạch nhập môn."
  },
  {
    index: 1,
    mountainName: "Linh Vân Đỉnh",
    rank: "Nhị Phẩm · Trúc Cơ Kỳ",
    outfitName: "Linh Vân Bào (Hoàng phẩm)",
    cloudColor: "#e3bd56",
    mountainDark: "#2a2419",
    mountainLight: "#6b5729",
    snowColor: "#ebe4cf",
    height: 5.7,
    pavilionColor: "#c99f3c",
    desc: "Linh vân quấn quanh đỉnh núi, giúp ngưng tụ linh khí và rèn thể phách vững chắc."
  },
  {
    index: 2,
    mountainName: "Huyền Băng Thần Sơn",
    rank: "Tam Phẩm · Kim Đan Kỳ",
    outfitName: "Huyền Thiên Y (Huyền phẩm)",
    cloudColor: "#64a9dc",
    mountainDark: "#162436",
    mountainLight: "#2e5982",
    snowColor: "#e7f3ff",
    height: 6.6,
    pavilionColor: "#4b8fc4",
    desc: "Sơn thể sừng sững trong sương lam, hàn khí ngưng tụ giúp tâm cảnh thanh tịnh."
  },
  {
    index: 3,
    mountainName: "Tử Tiêu Chiến Phong",
    rank: "Tứ Phẩm · Nguyên Anh Kỳ",
    outfitName: "Tử Kim Chiến Bào (Địa phẩm)",
    cloudColor: "#bc83e8",
    mountainDark: "#231733",
    mountainLight: "#55327a",
    snowColor: "#ece2f7",
    height: 7.5,
    pavilionColor: "#995ec9",
    desc: "Tử khí bốc lên từ địa mạch, rèn luyện sát phạt chi ý và hộ thể thần thông."
  },
  {
    index: 4,
    mountainName: "Cửu Thiên Nhật Nguyệt Sơn",
    rank: "Ngũ Phẩm · Hóa Thần Kỳ",
    outfitName: "Cửu Thiên Tiên Y (Thiên phẩm)",
    cloudColor: "#f4d98a",
    mountainDark: "#2e2514",
    mountainLight: "#7c6532",
    snowColor: "#f7f1dc",
    height: 8.4,
    pavilionColor: "#dfb95b",
    desc: "Đón ánh nhật nguyệt tinh hoa, là nơi tu sĩ cảm ngộ thiên địa pháp tắc."
  },
  {
    index: 5,
    mountainName: "Vạn Đạo Ngân Hà Sơn",
    rank: "Lục Phẩm · Đại La Chân Tiên",
    outfitName: "Vạn Đạo Tiên Bào (Tiên phẩm)",
    cloudColor: "#8ad9e8",
    mountainDark: "#152930",
    mountainLight: "#2f6a7a",
    snowColor: "#e6f7fa",
    height: 9.3,
    pavilionColor: "#62b7c9",
    desc: "Tiên quang lưu chuyển như dải ngân hà, hội tụ tinh hoa vạn đạo."
  },
  {
    index: 6,
    mountainName: "Hỗn Độn Thánh Hoàng Đỉnh",
    rank: "Thất Phẩm · Thánh Hoàng Cảnh",
    outfitName: "Hỗn Độn Thánh Hoàng Bào (Thánh phẩm)",
    cloudColor: "#ffbd65",
    mountainDark: "#2e1d10",
    mountainLight: "#855224",
    snowColor: "#fff0d6",
    height: 10.2,
    pavilionColor: "#e89c38",
    desc: "Đỉnh cao tối thượng giữa biển mây hỗn độn, uy áp trấn áp vạn cổ."
  }
];

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090a14);
scene.fog = new THREE.FogExp2(0x090a14, 0.016);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 13, 28);
camera.lookAt(0, 6, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Ánh sáng
scene.add(new THREE.AmbientLight(0xb8c7e8, 0.75));
const dirLight = new THREE.DirectionalLight(0xfff4dc, 1.5);
dirLight.position.set(15, 25, 18);
scene.add(dirLight);

const activeLight = new THREE.PointLight(0xf1d58d, 5, 20);
scene.add(activeLight);

// Sân thi đấu trung tâm
const arena = new THREE.Mesh(
  new THREE.CylinderGeometry(7.5, 8.6, 0.6, 48),
  new THREE.MeshStandardMaterial({ color: 0x171525, roughness: 0.75 })
);
arena.position.y = -0.3;
scene.add(arena);

const arenaBorder = new THREE.Mesh(
  new THREE.RingGeometry(5.6, 5.9, 64),
  new THREE.MeshBasicMaterial({ color: 0xf1d58d, side: THREE.DoubleSide })
);
arenaBorder.rotation.x = -Math.PI / 2;
arenaBorder.position.y = 0.02;
scene.add(arenaBorder);

// Hàm tạo đám mây 3D theo màu --cloud
function createCloud(colorHex, scale = 1) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    emissive: new THREE.Color(colorHex).multiplyScalar(0.22),
    roughness: 0.85,
    transparent: true,
    opacity: 0.92
  });
  const parts = [
    [0, 0, 0, 1.05],
    [-0.9, -0.1, 0.2, 0.75],
    [0.9, -0.05, -0.1, 0.8],
    [0.3, 0.32, 0.2, 0.7],
    [-0.4, 0.25, -0.2, 0.65]
  ];
  parts.forEach(([x, y, z, r]) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r * scale, 16, 16), mat);
    m.position.set(x * scale, y * scale, z * scale);
    group.add(m);
  });
  return group;
}

// Hàm tạo Tiên Đình / Lầu Các nhỏ trên sườn/đỉnh núi (tương ứng .pavilion)
function createPavilion(colorHex) {
  const pav = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x2b2438, roughness: 0.6 });
  const roofMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    emissive: new THREE.Color(colorHex).multiplyScalar(0.15),
    roughness: 0.4
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.9), wallMat);
  base.position.y = 0.25;
  pav.add(base);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.55, 4), roofMat);
  roof.position.y = 0.75;
  roof.rotation.y = Math.PI / 4;
  pav.add(roof);

  return pav;
}

// Hàm tạo Tu Sĩ ngồi thiền mặc Tiên Y (tương ứng .cultivator)
function createCultivator(data) {
  const group = new THREE.Group();
  const hex = new THREE.Color(data.cloudColor);

  const robeMat = new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex.clone().multiplyScalar(data.index === 0 ? 0.02 : 0.22),
    roughness: 0.45
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xe9c879, roughness: 0.3 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c7a5, roughness: 0.6 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x151520, roughness: 0.5 });

  const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.78, 0.48, 20), robeMat);
  lower.position.y = 0.24;
  group.add(lower);

  const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 0.68, 18), robeMat);
  upper.position.y = 0.78;
  group.add(upper);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.35, 0.09, 18), trimMat);
  belt.position.y = 0.54;
  group.add(belt);

  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.48, 12), robeMat);
  leftArm.position.set(-0.28, 0.75, 0.16);
  leftArm.rotation.set(0.7, 0, -0.45);
  group.add(leftArm);

  const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.48, 12), robeMat);
  rightArm.position.set(0.28, 0.75, 0.16);
  rightArm.rotation.set(0.7, 0, 0.45);
  group.add(rightArm);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 20), skinMat);
  head.position.y = 1.3;
  group.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.23, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hair.position.y = 1.33;
  hair.rotation.x = -0.2;
  group.add(hair);

  const knot = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.14, 14), hairMat);
  knot.position.set(0, 1.56, -0.04);
  group.add(knot);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.02, 12, 60),
    new THREE.MeshBasicMaterial({ color: hex })
  );
  ring.position.set(0, 1.08, -0.3);
  ring.visible = data.index > 0;
  group.add(ring);

  return { group, ring };
}

// Dựng 7 ngọn Tiên Sơn xếp vòng quanh sân thi đấu
const peaks = [];
const radius = 13;

peaksData.forEach((data, i) => {
  const angle = (i / 7) * Math.PI * 2 - Math.PI / 2;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;

  const peakGroup = new THREE.Group();
  peakGroup.position.set(x, 0, z);

  // Thân núi
  const mountainMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(data.mountainLight),
    emissive: new THREE.Color(data.mountainDark).multiplyScalar(0.25),
    roughness: 0.85,
    flatShading: true
  });
  const mountain = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 3.8, data.height, 9),
    mountainMat
  );
  mountain.position.y = data.height / 2;
  peakGroup.add(mountain);

  // Chóp tuyết trên đỉnh núi (tương ứng .peak:before)
  const snowHeight = data.height * 0.24;
  const snowCap = new THREE.Mesh(
    new THREE.ConeGeometry(1.22, snowHeight, 9),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(data.snowColor),
      roughness: 0.6,
      flatShading: true
    })
  );
  snowCap.position.y = data.height + snowHeight * 0.35;
  peakGroup.add(snowCap);

  // Tiên đình nhỏ bên sườn núi
  const pavilion = createPavilion(data.pavilionColor);
  pavilion.position.set(1.25, data.height * 0.45, 0.9);
  pavilion.lookAt(0, data.height * 0.45, 0);
  peakGroup.add(pavilion);

  // Đám mây bao quanh đỉnh núi
  const cloud = createCloud(data.cloudColor, 1.08);
  cloud.position.y = data.height + 0.45;
  peakGroup.add(cloud);

  // Nhân vật ngồi tu luyện phía trên đám mây
  const { group: cultivator, ring } = createCultivator(data);
  cultivator.position.y = data.height + 0.95;
  cultivator.lookAt(0, data.height + 0.95, 0);
  peakGroup.add(cultivator);

  scene.add(peakGroup);
  peaks.push({ data, x, z, peakGroup, cloud, cultivator, ring });
});

// Hạt linh khí toàn cảnh
const pCount = 360;
const pPos = new Float32Array(pCount * 3);
for (let i = 0; i < pCount; i++) {
  pPos[i * 3] = (Math.random() - 0.5) * 38;
  pPos[i * 3 + 1] = Math.random() * 18;
  pPos[i * 3 + 2] = (Math.random() - 0.5) * 38;
}
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
const pMat = new THREE.PointsMaterial({ color: 0xf1d58d, size: 0.12 });
const particles = new THREE.Points(pGeo, pMat);
scene.add(particles);

// Trạng thái tu luyện từng ngọn núi

  const d = peaksData[activeIdx];
  const prog = progressList[activeIdx];

  document.documentElement.style.setProperty('--cloud', d.cloudColor);
  mountainTitleEl.textContent = `${d.mountainName}`;
  mountainRankEl.textContent = d.rank;
  mountainOutfitEl.textContent = `Tiên Y: ${d.outfitName}`;
  mountainDescEl.textContent = d.desc;

  progressBarEl.style.width = `${prog}%`;
  progressTextEl.textContent = `${prog}%`;
  trainBtnEl.disabled = prog >= 100;
  trainBtnEl.textContent = prog >= 100 ? 'Đã viên mãn đỉnh này' : 'Tu Luyện (+25%)';

  activeLight.color.set(d.cloudColor);
  pMat.color.set(d.cloudColor);

  Array.from(mountainSelectEl.children).forEach((b, idx) => {
    b.classList.toggle('active', idx === activeIdx);
  });
}

trainBtnEl.addEventListener('click', () => {
  const d = peaksData[activeIdx];
  progressList[activeIdx] = Math.min(100, progressList[activeIdx] + 25);
  logEl.textContent = `Hấp thu linh khí tại ${d.mountainName} — Tiến độ: ${progressList[activeIdx]}%.`;
  if (progressList[activeIdx] === 100 && activeIdx < peaksData.length - 1) {
    logEl.textContent = `${d.mountainName} đã viên mãn! Có thể chuyển lên ngọn thứ ${activeIdx + 2}.`;
  }
  renderUI();
});

renderUI();

let camAngle = 0;
function animate() {
  requestAnimationFrame(animate);
  const t = Date.now() * 0.002;

  peaks.forEach((p, idx) => {
    // Mây trôi nhẹ như @keyframes cloudFloat
    p.cloud.position.y = p.data.height + 0.45 + Math.sin(t * 0.8 + idx) * 0.13;
    p.cloud.rotation.y += 0.0025;

    // Tu sĩ tọa thiền nhấp nhô như @keyframes meditate
    p.cultivator.position.y = p.data.height + 0.95 + Math.sin(t * 1.1 + idx) * 0.09;
    if (p.ring.visible) p.ring.rotation.z -= 0.015;
  });

  const cur = peaks[activeIdx];
  activeLight.position.set(cur.x * 0.85, cur.data.height + 3, cur.z * 0.85);

  camAngle += 0.002;
  camera.position.x = Math.sin(camAngle) * 27;
  camera.position.z = Math.cos(camAngle) * 27;
  camera.lookAt(0, 6, 0);

  arenaBorder.rotation.z += 0.004;

  const pos = particles.geometry.attributes.position.array;
  for (let i = 1; i < pos.length; i += 3) {
    pos[i] += 0.02;
    if (pos[i] > 18) pos[i] = 0;
  }
  particles.geometry.attributes.position.needsUpdate = true;

  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
let activeIdx = 0;
const progressList = peaksData.map(() => 0);

const mountainSelectEl = document.getElementById('mountainSelect');
const mountainTitleEl = document.getElementById('mountainTitle');
const mountainRankEl = document.getElementById('mountainRank');
const mountainOutfitEl = document.getElementById('mountainOutfit');
const mountainDescEl = document.getElementById('mountainDesc');
const progressBarEl = document.getElementById('progressBar');
const progressTextEl = document.getElementById('progressText');
const trainBtnEl = document.getElementById('trainBtn');
const logEl = document.getElementById('log');

// Gắn marker/nhãn người chơi online lên từng ngọn núi 3D
const peakMarkers = peaks.map(p => {
  const marker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    new THREE.MeshBasicMaterial({ color: 0xffe58f })
  );
  marker.position.set(0, p.data.height + 2.65, 0);
  marker.visible = false;
  p.peakGroup.add(marker);
  return marker;
});

function sync3DWithMultiplayer(players = []) {
  const list = Array.isArray(players) ? players : [];
  peaks.forEach((p, idx) => {
    const here = list.filter(pl => Number(pl.mountain) === idx);
    peakMarkers[idx].visible = here.length > 0;
    if (here.length > 0) {
      // Nếu có người chơi ở đỉnh này, đổi màu marker theo người đầu tiên
      const colorHex = here[0].id === window.mpSelf?.id ? 0x7ef9a8 : 0xffd166;
      peakMarkers[idx].material.color.setHex(colorHex);
    }
  });
}

function selectPeak(idx, emitMove = true) {
  activeIdx = idx;
  renderUI();
  const d = peaksData[activeIdx];
  if (logEl) logEl.textContent = `Đã chuyển tầm nhìn tới ${d.mountainName}.`;
  if (emitMove && window.mpSocket?.connected) {
    window.mpSocket.emit("player:move", { mountain: activeIdx });
  }
}

if (mountainSelectEl) {
  peaksData.forEach((d, idx) => {
    const btn = document.createElement('button');
    btn.textContent = `${idx + 1}`;
    btn.title = d.mountainName;
    btn.style.borderColor = d.cloudColor;
    btn.addEventListener('click', () => selectPeak(idx, true));
    mountainSelectEl.appendChild(btn);
  });
}

function renderUI() {
  const d = peaksData[activeIdx];
  const prog = progressList[activeIdx];

  document.documentElement.style.setProperty('--cloud', d.cloudColor);
  if (mountainTitleEl) mountainTitleEl.textContent = `${d.mountainName}`;
  if (mountainRankEl) mountainRankEl.textContent = d.rank;
  if (mountainOutfitEl) mountainOutfitEl.textContent = `Tiên Y: ${d.outfitName}`;
  if (mountainDescEl) mountainDescEl.textContent = d.desc;

  if (progressBarEl) progressBarEl.style.width = `${prog}%`;
  if (progressTextEl) progressTextEl.textContent = `${prog}%`;
  if (trainBtnEl) {
    trainBtnEl.disabled = prog >= 100;
    trainBtnEl.textContent = prog >= 100 ? 'Đã viên mãn đỉnh này' : 'Tu Luyện (+25%)';
  }

  activeLight.color.set(d.cloudColor);
  pMat.color.set(d.cloudColor);

  if (mountainSelectEl) {
    Array.from(mountainSelectEl.children).forEach((b, idx) => {
      b.classList.toggle('active', idx === activeIdx);
    });
  }
}

if (trainBtnEl) {
  trainBtnEl.addEventListener('click', () => {
    const d = peaksData[activeIdx];
    progressList[activeIdx] = Math.min(100, progressList[activeIdx] + 25);
    if (logEl) {
      logEl.textContent = `Hấp thu linh khí tại ${d.mountainName} — Tiến độ: ${progressList[activeIdx]}%.`;
      if (progressList[activeIdx] === 100 && activeIdx < peaksData.length - 1) {
        logEl.textContent = `${d.mountainName} đã viên mãn! Có thể chuyển lên ngọn thứ ${activeIdx + 2}.`;
      }
    }
    renderUI();
  });
}

// Lắng nghe cập nhật người chơi từ client-multiplayer.js (nếu có)
window.addEventListener("mp:playersUpdated", e => {
  sync3DWithMultiplayer(e.detail || []);
});

renderUI();

let camAngle = 0;
function animate() {
  requestAnimationFrame(animate);
  const t = Date.now() * 0.002;

  peaks.forEach((p, idx) => {
    p.cloud.position.y = p.data.height + 0.45 + Math.sin(t * 0.8 + idx) * 0.13;
    p.cloud.rotation.y += 0.0025;

    p.cultivator.position.y = p.data.height + 0.95 + Math.sin(t * 1.1 + idx) * 0.09;
    if (p.ring.visible) p.ring.rotation.z -= 0.015;

    if (peakMarkers[idx].visible) {
      peakMarkers[idx].rotation.y += 0.03;
      peakMarkers[idx].position.y = p.data.height + 2.65 + Math.sin(t * 1.5 + idx) * 0.12;
    }
  });

  const cur = peaks[activeIdx];
  activeLight.position.set(cur.x * 0.85, cur.data.height + 3, cur.z * 0.85);

  camAngle += 0.002;
  camera.position.x = Math.sin(camAngle) * 27;
  camera.position.z = Math.cos(camAngle) * 27;
  camera.lookAt(0, 6, 0);

  arenaBorder.rotation.z += 0.004;

  const pos = particles.geometry.attributes.position.array;
  for (let i = 1; i < pos.length; i += 3) {
    pos[i] += 0.02;
    if (pos[i] > 18) pos[i] = 0;
  }
  particles.geometry.attributes.position.needsUpdate = true;

  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
