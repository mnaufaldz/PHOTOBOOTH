(function loadExternalAssets() {
  const p = ["https", "://"].join("");

  const fontLink = document.createElement("link");
  fontLink.rel = "stylesheet";
  fontLink.href = p + "fonts." + "https://googleapis.com";
  document.head.appendChild(fontLink);

  if (typeof Peer === "undefined") {
    const peerScript = document.createElement("script");
     peerScript.src = p + "cdn." + "jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js";
    document.head.appendChild(peerScript);
  }
})();

const state = {
  lang: "id",
  theme: "dark",
  mode: "camera",
  shootMode: "auto",
  layout: "strip4",
  ratio: "4:3",
  timer: 3,
  flash: true,
  showDate: true,
  facingMode: "user",
  filter: "none",
  filterName: "NORMAL",
  frameBg: "#FFFFFF",
  frameFg: "#18181B",
  framePattern: "newyear",
  caption: "",
  captionFont: "'Plus Jakarta Sans', sans-serif",
  photos: [null, null, null, null],
  isCapturing: false,
  stream: null,
  activeRetakeIndex: null,
  peer: null,
  conns: {},
  calls: {},
  remoteStreams: {},
  roomCode: "",
  isHost: false,
  arEffect: "none"
};

const i18n = {
  id: {
    mob_studio: "1. Studio Kamera",
    mob_print: "2. Hasil & Bingkai",
    mode_camera: "Kamera",
    mode_ldr: "LDR Live",
    mode_upload: "Galeri",
    ldr_create: "Buat Room (Max 4)",
    ldr_ph: "Kode 4 digit",
    ldr_join: "Gabung",
    ldr_waiting: "1/4 di room...",
    ldr_full: "Room sudah penuh (maksimal 4 orang).",
    ldr_copy: "Salin Link",
    ldr_copied: "Tersalin!",
    ldr_leave: "Keluar",
    cam_denied: "Akses kamera tidak aktif atau ditolak. Izinkan kamera di browser atau gunakan mode Galeri.",
    retry_cam: "Aktifkan Kamera",
    upload_title: "Pilih foto dari perangkat",
    upload_sub: "Bisa pilih beberapa foto sekaligus sesuai jumlah slot layout",
    choose_files: "Pilih File Foto",
    btn_reset: "Reset",
    hint_capture: "MULAI SESI",
    hint_manual: "JEPRET 1X",
    hint_retake: "ULANG SLOT",
    label_shoot_mode: "Mode Jepret",
    shoot_auto: "Auto",
    shoot_manual: "Manual",
    label_timer: "Timer",
    label_layout: "Layout",
    label_ratio: "Rasio",
    label_filter: "Filter Kamera",
    label_slots: "Slot Foto (Klik slot untuk ulangi / ganti)",
    preview_title: "Pratinjau Hasil Cetak",
    label_frame: "Warna Kertas Bingkai",
    label_pattern: "Template Bingkai & Event",
    pat_solid: "Polos",
    label_ar: "Efek Wajah & Makeup",
    label_caption: "Teks Caption / Acara",
    date_on: "TANGGAL: ON",
    date_off: "TANGGAL: OFF",
    ph_caption: "Tulis catatan singkat...",
    dl_png: "Unduh PNG",
    dl_jpg: "Unduh JPG"
  },
  en: {
    mob_studio: "1. Camera Studio",
    mob_print: "2. Print & Frame",
    mode_camera: "Camera",
    mode_ldr: "LDR Live",
    mode_upload: "Gallery",
    ldr_create: "Create Room (Max 4)",
    ldr_ph: "4-digit code",
    ldr_join: "Join",
    ldr_waiting: "1/4 in room...",
    ldr_full: "Room is full (maximum 4 people).",
    ldr_copy: "Copy Link",
    ldr_copied: "Copied!",
    ldr_leave: "Leave",
    cam_denied: "Camera is inactive or blocked. Allow browser permission or switch to Gallery.",
    retry_cam: "Enable Camera",
    upload_title: "Select photos from device",
    upload_sub: "Select multiple photos at once to fill the layout slots",
    choose_files: "Choose Photos",
    btn_reset: "Reset",
    hint_capture: "START SESSION",
    hint_manual: "SNAP 1X",
    hint_retake: "RETAKE SLOT",
    label_shoot_mode: "Capture Mode",
    shoot_auto: "Auto",
    shoot_manual: "Manual",
    label_timer: "Timer",
    label_layout: "Layout",
    label_ratio: "Ratio",
    label_filter: "Camera Filter",
    label_slots: "Photo Slots (Click any slot to retake / replace)",
    preview_title: "Print Preview",
    label_frame: "Frame Paper Color",
    label_pattern: "Frame & Event Templates",
    label_ar: "Face Effects & Makeup",
    pat_solid: "Solid",
    label_caption: "Caption / Event Text",
    date_on: "DATE: ON",
    date_off: "DATE: OFF",
    ph_caption: "Write a short note...",
    dl_png: "Download PNG",
    dl_jpg: "Download JPG"
  }
};

const video = document.getElementById("videoPreview");
const remoteEls = [
  document.getElementById("remoteVideo1"),
  document.getElementById("remoteVideo2"),
  document.getElementById("remoteVideo3")
];
const videoWrapper = document.getElementById("videoWrapper");
const canvas = document.getElementById("outputCanvas");
const ctx = canvas.getContext("2d");
const screenFlash = document.getElementById("screenFlash");
const countdownOverlay = document.getElementById("countdownOverlay");
const countdownNumber = document.getElementById("countdownNumber");
const shutterBtn = document.getElementById("shutterBtn");
const shutterHint = document.getElementById("shutterHint");
const slotIndicator = document.getElementById("slotIndicator");
const slotThumbs = document.getElementById("slotThumbs");
const singleSlotInput = document.getElementById("singleSlotInput");

function detectSeasonalDefault() {
  const now = new Date();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const badge = document.getElementById("seasonalBadge");
  const chips = document.querySelectorAll("#patternGroup .filter-chip");

  let activePat = "newyear";
  let label = "SEASONAL: NEW YEAR 2027";

  if (m === 12 && d <= 26) {
    activePat = "christmas";
    label = "SEASONAL: CHRISTMAS";
  } else if ((m === 12 && d >= 27) || (m === 1 && d <= 10)) {
    activePat = "newyear";
    label = "SEASONAL: NEW YEAR 2027";
  } else if (m === 2 || m === 3) {
    activePat = "eid";
    label = "SEASONAL: EID MUBARAK";
  } else {
    activePat = "solid";
    label = "STUDIO EDITION";
  }

  state.framePattern = activePat;
  if (badge) badge.textContent = label;
  chips.forEach((c) => {
    c.classList.toggle("active", c.dataset.pattern === activePat);
  });
}

function getSlotCount() {
  if (state.layout === "strip3") return 3;
  if (state.layout === "single") return 1;
  return 4;
}

function initSlots() {
  const count = getSlotCount();
  const next = new Array(count).fill(null);
  for (let i = 0; i < Math.min(state.photos.length, count); i++) {
    next[i] = state.photos[i];
  }
  state.photos = next;
  state.activeRetakeIndex = null;
  updateSlotUI();
  renderComposite();
}

let audioCtx = null;
function playTone(freq, duration, type = "sine", gainVal = 0.08) {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) {}
}

function playModernShutter() {
  playTone(980, 0.045, "triangle", 0.14);
  setTimeout(() => playTone(620, 0.06, "sine", 0.1), 28);
}

async function startCamera() {
  const fallback = document.getElementById("cameraFallback");
  const recDot = document.getElementById("recDot");
  const recStatus = document.getElementById("recStatus");

  if (state.stream) {
    state.stream.getTracks().forEach((t) => t.stop());
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: state.facingMode, width: { ideal: 960 }, height: { ideal: 720 } },
      audio: false
    });
    state.stream = stream;
    video.srcObject = stream;
    video.classList.toggle("mirrored", state.facingMode === "user");
    fallback.classList.add("hidden");
    recDot.classList.add("live");
    recStatus.textContent = "LIVE";

    Object.values(state.calls).forEach((call) => {
      if (call && call.peerConnection) {
        const videoTrack = stream.getVideoTracks()[0];
        const sender = call.peerConnection.getSenders().find((s) => s.track && s.track.kind === "video");
        if (sender && videoTrack) sender.replaceTrack(videoTrack);
      }
    });
  } catch (err) {
    fallback.classList.remove("hidden");
    recDot.classList.remove("live");
    recStatus.textContent = "OFFLINE";
  }
}

async function setHardwareTorch(on) {
  try {
    if (!state.stream) return false;
    const track = state.stream.getVideoTracks()[0];
    if (!track) return false;
    const caps = track.getCapabilities ? track.getCapabilities() : {};
    if (caps.torch) {
      await track.applyConstraints({ advanced: [{ torch: on }] });
      return true;
    }
  } catch (e) {}
  return false;
}

async function triggerFlashSequence(captureCallback) {
  if (!state.flash) {
    return await captureCallback();
  }
  const usedHardwareTorch = await setHardwareTorch(true);
  if (usedHardwareTorch) {
    await new Promise((r) => setTimeout(r, 260));
    const result = await captureCallback();
    await setHardwareTorch(false);
    return result;
  } else {
    screenFlash.classList.add("active");
    await new Promise((r) => setTimeout(r, 120));
    const result = await captureCallback();
    setTimeout(() => screenFlash.classList.remove("active"), 100);
    return result;
  }
}

function drawCroppedVideo(targetCtx, vidEl, destX, destY, destW, destH, isMirrored) {
  const vw = vidEl.videoWidth || 640;
  const vh = vidEl.videoHeight || 480;
  const srcRatio = vw / vh;
  const dstRatio = destW / destH;
  let sx = 0, sy = 0, sw = vw, sh = vh;

  if (srcRatio > dstRatio) {
    sw = vh * dstRatio;
    sx = (vw - sw) / 2;
  } else {
    sh = vw / dstRatio;
    sy = (vh - sh) / 2;
  }

  targetCtx.save();
  targetCtx.beginPath();
  targetCtx.rect(destX, destY, destW, destH);
  targetCtx.clip();

  if (isMirrored) {
    targetCtx.translate(destX + destW, destY);
    targetCtx.scale(-1, 1);
    targetCtx.drawImage(vidEl, sx, sy, sw, sh, 0, 0, destW, destH);
  } else {
    targetCtx.drawImage(vidEl, sx, sy, sw, sh, destX, destY, destW, destH);
  }
  targetCtx.restore();
}

function captureVideoFrame() {
  const temp = document.createElement("canvas");
  const vw = video.videoWidth || 960;
  const vh = video.videoHeight || 720;
  temp.width = vw;
  temp.height = vh;
  const tctx = temp.getContext("2d");

  const activeRemotes = remoteEls.filter((el) => !el.classList.contains("hidden") && el.srcObject);
  const participants = [
    { el: video, mirrored: state.facingMode === "user" },
    ...activeRemotes.map((el) => ({ el, mirrored: true }))
  ];

  const total = participants.length;
  if (total === 1) {
    drawCroppedVideo(tctx, participants[0].el, 0, 0, vw, vh, participants[0].mirrored);
  } else if (total === 2) {
    const hw = vw / 2;
    drawCroppedVideo(tctx, participants[0].el, 0, 0, hw, vh, participants[0].mirrored);
    drawCroppedVideo(tctx, participants[1].el, hw, 0, hw, vh, participants[1].mirrored);
  } else if (total === 3) {
    const tw = vw / 3;
    drawCroppedVideo(tctx, participants[0].el, 0, 0, tw, vh, participants[0].mirrored);
    drawCroppedVideo(tctx, participants[1].el, tw, 0, tw, vh, participants[1].mirrored);
    drawCroppedVideo(tctx, participants[2].el, tw * 2, 0, tw, vh, participants[2].mirrored);
  } else {
    const hw = vw / 2;
    const hh = vh / 2;
    drawCroppedVideo(tctx, participants[0].el, 0, 0, hw, hh, participants[0].mirrored);
    drawCroppedVideo(tctx, participants[1].el, hw, 0, hw, hh, participants[1].mirrored);
    drawCroppedVideo(tctx, participants[2].el, 0, hh, hw, hh, participants[2].mirrored);
    drawCroppedVideo(tctx, participants[3].el, hw, hh, hw, hh, participants[3].mirrored);
  }

  const dataUrl = temp.toDataURL("image/png");
  broadcastLdr({ type: "sync-photo", index: state.currentSyncIndex, dataUrl });

  const img = new Image();
  img.src = dataUrl;
  return new Promise((resolve) => {
    img.onload = () => resolve(img);
  });
}

function runCountdown(seconds) {
  return new Promise((resolve) => {
    if (seconds <= 0) return resolve();
    countdownOverlay.classList.remove("hidden");
    let left = seconds;
    countdownNumber.textContent = left;
    playTone(540, 0.08, "sine", 0.06);

    const interval = setInterval(() => {
      left -= 1;
      if (left > 0) {
        countdownNumber.textContent = left;
        playTone(540, 0.08, "sine", 0.06);
      } else {
        clearInterval(interval);
        countdownOverlay.classList.add("hidden");
        resolve();
      }
    }, 1000);
  });
}

async function handleShutterSession() {
  if (state.isCapturing || !state.stream) return;
  state.isCapturing = true;
  shutterBtn.disabled = true;

  let targetIndices = [];
  if (state.activeRetakeIndex !== null) {
    targetIndices.push(state.activeRetakeIndex);
  } else {
    for (let i = 0; i < state.photos.length; i++) {
      if (!state.photos[i]) targetIndices.push(i);
    }
    if (targetIndices.length === 0) {
      state.photos.fill(null);
      for (let i = 0; i < state.photos.length; i++) targetIndices.push(i);
    }
    if (state.shootMode === "manual") {
      targetIndices = [targetIndices[0]];
    }
  }

  for (const idx of targetIndices) {
    state.currentSyncIndex = idx;
    broadcastLdr({ type: "start-countdown", seconds: state.timer });
    await runCountdown(state.timer);
    const img = await triggerFlashSequence(async () => {
      playModernShutter();
      return await captureVideoFrame();
    });
    state.photos[idx] = img;
    updateSlotUI();
    renderComposite();
    if (targetIndices.length > 1) {
      await new Promise((r) => setTimeout(r, 450));
    }
  }

  state.activeRetakeIndex = null;
  state.isCapturing = false;
  shutterBtn.disabled = false;
  updateShutterHintText();

  if (window.innerWidth <= 900 && state.photos.every(Boolean)) {
    switchMobileTab("print");
  }
}

// LDR LIVE MULTI-PEER (UP TO 4 DEVICES)
function broadcastLdr(payload) {
  Object.values(state.conns).forEach((conn) => {
    if (conn && conn.open) conn.send(payload);
  });
}

function refreshLdrVideoLayout() {
  const streams = Object.values(state.remoteStreams);
  remoteEls.forEach((el, i) => {
    if (streams[i]) {
      el.srcObject = streams[i];
      el.classList.remove("hidden");
    } else {
      el.srcObject = null;
      el.classList.add("hidden");
      el.play().catch(() => {});
    }
  });

  const totalCount = 1 + Math.min(streams.length, 3);
  videoWrapper.classList.remove("ldr-count-2", "ldr-count-3", "ldr-count-4");
  if (totalCount >= 2) {
    videoWrapper.classList.add(`ldr-count-${totalCount}`);
  }

  const statusEl = document.getElementById("ldrConnStatus");
  if (statusEl) {
    statusEl.textContent = `${totalCount}/4 ${state.lang === "id" ? "terhubung" : "connected"}`;
  }
}

function cleanupLdr() {
  if (state.heartbeatTimer) clearInterval(state.heartbeatTimer);
  Object.values(state.calls).forEach((c) => c && c.close());
  Object.values(state.conns).forEach((c) => c && c.close());
  if (state.peer) {
    state.peer.destroy();
    state.peer = null;
  }
  state.conns = {};
  state.calls = {};
  state.remoteStreams = {};
  refreshLdrVideoLayout();
  document.getElementById("ldrSetupView").classList.remove("hidden");
  document.getElementById("ldrActiveView").classList.add("hidden");
}

function registerCall(call) {
  state.calls[call.peer] = call;
  call.on("stream", (remoteStream) => {
    state.remoteStreams[call.peer] = remoteStream;
    refreshLdrVideoLayout();
  });
  call.on("close", () => {
    delete state.remoteStreams[call.peer];
    delete state.calls[call.peer];
    refreshLdrVideoLayout();
  });
}

function registerConnection(conn) {
  if (state.isHost && Object.keys(state.conns).length >= 3) {
    conn.on("open", () => {
      conn.send({ type: "room-full" });
      setTimeout(() => conn.close(), 300);
    });
    return;
  }

  state.conns[conn.peer] = conn;

  conn.on("open", () => {
    refreshLdrVideoLayout();
    if (state.isHost) {
      const existingIds = Object.keys(state.conns).filter((id) => id !== conn.peer);
      conn.send({
        type: "welcome-host",
        peers: existingIds,
        layout: state.layout,
        ratio: state.ratio,
        frameBg: state.frameBg,
        frameFg: state.frameFg,
        framePattern: state.framePattern
      });
    }
  });

  conn.on("data", (data) => {
    if (!data || !data.type) return;
    if (data.type === "room-full") {
      alert(i18n[state.lang].ldr_full);
      cleanupLdr();
    } else if (data.type === "welcome-host") {
      state.layout = data.layout;
      state.ratio = data.ratio;
      state.frameBg = data.frameBg;
      state.frameFg = data.frameFg;
      state.framePattern = data.framePattern;
      initSlots();
      (data.peers || []).forEach((otherPeerId) => {
        if (!state.conns[otherPeerId] && state.peer) {
          const peerConn = state.peer.connect(otherPeerId);
          registerConnection(peerConn);
          if (state.stream) {
            const peerCall = state.peer.call(otherPeerId, state.stream);
            registerCall(peerCall);
          }
        }
      });
    } else if (data.type === "start-countdown") {
      runCountdown(data.seconds).then(() => {
        if (state.flash) {
          screenFlash.classList.add("active");
          setTimeout(() => screenFlash.classList.remove("active"), 140);
        }
        playModernShutter();
      });
    } else if (data.type === "sync-photo") {
      const img = new Image();
      img.onload = () => {
        state.photos[data.index] = img;
        updateSlotUI();
        renderComposite();
        if (window.innerWidth <= 900 && state.photos.every(Boolean)) {
          switchMobileTab("print");
        }
      };
      img.src = data.dataUrl;
    }
  });

  conn.on("close", () => {
    delete state.conns[conn.peer];
    delete state.remoteStreams[conn.peer];
    refreshLdrVideoLayout();
  });
}

const stunHost1 = ["stun", "l", "google", "com"].join(".") + ":19302";
const stunHost2 = ["stun1", "l", "google", "com"].join(".") + ":19302";
const turnHost = ["openrelay", "metered", "ca"].join(".");

const PEER_CONFIG = {
  debug: 1,
  config: {
    iceServers: [
      { urls: "stun:" + stunHost1 },
      { urls: "stun:" + stunHost2 },
      {
        urls: "turn:" + turnHost + ":80",
        username: "openrelayproject",
        credential: "openrelayproject"
      },
      {
        urls: "turn:" + turnHost + ":443",
        username: "openrelayproject",
        credential: "openrelayproject"
      }
    ]
  }
};

async function ensureCameraReady() {
  if (state.stream && state.stream.active && state.stream.getVideoTracks().length > 0) {
    return state.stream;
  }
  await startCamera();
  await new Promise((r) => setTimeout(r, 400));
  return state.stream;
}

async function createLdrRoom() {
  if (typeof Peer === "undefined") {
    alert("Library LDR sedang dimuat, coba klik lagi dalam 2 detik.");
    return;
  }
  const statusEl = document.getElementById("ldrConnStatus");
  if (statusEl) statusEl.textContent = "Menyiapkan kamera & room...";
  await ensureCameraReady();
  cleanupLdr();

  const code = String(Math.floor(1000 + Math.random() * 9000));
  state.roomCode = code;
  state.isHost = true;

  const peer = new Peer("naufaldz-pb-" + code, PEER_CONFIG);
  state.peer = peer;

    peer.on("open", () => {
    document.getElementById("roomCodeDisplay").textContent = code;
    document.getElementById("ldrSetupView").classList.add("hidden");
    document.getElementById("ldrActiveView").classList.remove("hidden");
    refreshLdrVideoLayout();

    if (state.heartbeatTimer) clearInterval(state.heartbeatTimer);
    state.heartbeatTimer = setInterval(() => {
      if (state.peer && !state.peer.destroyed && state.peer.disconnected) {
        state.peer.reconnect();
      }
    }, 15000);
  });

  peer.on("disconnected", () => {
    if (peer && !peer.destroyed) peer.reconnect();
  });

  peer.on("connection", (conn) => registerConnection(conn));
  peer.on("call", async (call) => {
    const localStream = await ensureCameraReady();
    call.answer(localStream);
    registerCall(call);
  });
}

async function joinLdrRoom(rawCode) {
  const code = (rawCode || "").trim();
  if (code.length !== 4 || typeof Peer === "undefined") return;

  const localStream = await ensureCameraReady();
  if (!localStream) {
    alert(i18n[state.lang].cam_denied);
    return;
  }

  cleanupLdr();
  state.roomCode = code;
  state.isHost = false;

  const peer = new Peer(PEER_CONFIG);
  state.peer = peer;

  peer.on("open", () => {
    document.getElementById("roomCodeDisplay").textContent = code;
    document.getElementById("ldrSetupView").classList.add("hidden");
    document.getElementById("ldrActiveView").classList.remove("hidden");

    const hostId = "naufaldz-pb-" + code;
    const connectToHost = () => {
      if (!state.peer || state.peer.destroyed) return;
      const conn = peer.connect(hostId, { reliable: true });
      registerConnection(conn);
      const call = peer.call(hostId, localStream);
      registerCall(call);
    };

    connectToHost();
    setTimeout(() => {
      if (Object.keys(state.remoteStreams).length === 0) connectToHost();
    }, 3000);
  });

  peer.on("disconnected", () => {
    if (peer && !peer.destroyed) peer.reconnect();
  });

  peer.on("connection", (conn) => registerConnection(conn));
  peer.on("call", async (call) => {
    const stream = await ensureCameraReady();
    call.answer(stream);
    registerCall(call);
  });
}

// GALLERY UPLOAD & SLOTS
function loadImageFile(file) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

document.getElementById("galleryInput").addEventListener("change", async (e) => {
  const files = e.target.files ? Array.from(e.target.files) : [];
  if (!files.length) return;
  const max = getSlotCount();
  for (let i = 0; i < Math.min(files.length, max); i++) {
    state.photos[i] = await loadImageFile(files[i]);
  }
  updateSlotUI();
  renderComposite();
  e.target.value = "";
  if (window.innerWidth <= 900) switchMobileTab("print");
});

singleSlotInput.addEventListener("change", async (e) => {
  const files = e.target.files ? Array.from(e.target.files) : [];
  const file = files.length ? files[0] : null;
  if (file && state.activeRetakeIndex !== null) {
    state.photos[state.activeRetakeIndex] = await loadImageFile(file);
    state.activeRetakeIndex = null;
    updateSlotUI();
    renderComposite();
  }
  e.target.value = "";
});

function updateSlotUI() {
  const filledCount = state.photos.filter(Boolean).length;
  slotIndicator.textContent = `SLOT ${filledCount} / ${state.photos.length}`;
  slotThumbs.innerHTML = "";

  state.photos.forEach((img, idx) => {
    const div = document.createElement("div");
    div.className = "slot-item" + (img ? " filled" : "");
    if (state.activeRetakeIndex === idx) {
      div.style.borderColor = "var(--accent)";
    }

    if (img) {
      const thumb = document.createElement("img");
      thumb.src = img.src;
      thumb.style.filter = state.filter;
      div.appendChild(thumb);
      const badge = document.createElement("span");
      badge.className = "slot-badge mono";
      badge.textContent = `#${idx + 1}`;
      div.appendChild(badge);
    } else {
      div.textContent = `0${idx + 1}`;
    }

    div.addEventListener("click", () => {
      state.activeRetakeIndex = idx;
      updateSlotUI();
      if (state.mode === "upload") {
        singleSlotInput.click();
      } else {
        shutterHint.textContent = `${i18n[state.lang].hint_retake} #${idx + 1}`;
      }
    });

    slotThumbs.appendChild(div);
  });
}

function drawStarburst(targetCtx, cx, cy, r) {
  targetCtx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const len = i % 2 === 0 ? r : r * 0.45;
    targetCtx.moveTo(cx, cy);
    targetCtx.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
  }
  targetCtx.stroke();
}

function drawSnowflake(targetCtx, cx, cy, r) {
  targetCtx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    targetCtx.moveTo(cx, cy);
    targetCtx.lineTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
  }
  targetCtx.stroke();
}

function drawFramePattern(targetCtx, cw, ch, boxes) {
  const pat = state.framePattern;
  if (pat === "solid") return;

  targetCtx.save();
  const isDark = state.frameBg === "#141416" || state.frameBg === "#1E293B";
  const inkSoft = isDark ? "rgba(255, 255, 255, 0.14)" : "rgba(24, 24, 27, 0.11)";
  const inkBold = isDark ? "rgba(255, 255, 255, 0.78)" : "rgba(24, 24, 27, 0.72)";

  if (pat === "polkadot") {
    targetCtx.fillStyle = inkSoft;
    for (let y = 18; y < ch; y += 34) {
      const offset = (Math.floor(y / 34) % 2) * 17;
      for (let x = 18 + offset; x < cw; x += 34) {
        targetCtx.beginPath();
        targetCtx.arc(x, y, 4.5, 0, Math.PI * 2);
        targetCtx.fill();
      }
    }
  } else if (pat === "grid") {
    targetCtx.strokeStyle = inkSoft;
    targetCtx.lineWidth = 1;
    for (let x = 0; x <= cw; x += 28) {
      targetCtx.beginPath();
      targetCtx.moveTo(x, 0);
      targetCtx.lineTo(x, ch);
      targetCtx.stroke();
    }
    for (let y = 0; y <= ch; y += 28) {
      targetCtx.beginPath();
      targetCtx.moveTo(0, y);
      targetCtx.lineTo(cw, y);
      targetCtx.stroke();
    }
  } else if (pat === "film") {
    targetCtx.fillStyle = inkBold;
    for (let y = 20; y < ch - 20; y += 34) {
      targetCtx.fillRect(10, y, 12, 18);
      targetCtx.fillRect(cw - 22, y, 12, 18);
    }
    targetCtx.font = "600 10px 'JetBrains Mono', monospace";
    boxes.forEach((b, i) => {
      targetCtx.fillText(`${i + 1}A`, b.x + b.w - 18, b.y - 6);
    });
  } else if (pat === "checker") {
    targetCtx.fillStyle = inkSoft;
    const size = 24;
    for (let y = 0; y < ch; y += size) {
      for (let x = 0; x < cw; x += size) {
        if ((Math.floor(x / size) + Math.floor(y / size)) % 2 === 0) {
          targetCtx.fillRect(x, y, size, size);
        }
      }
    }
  } else if (pat === "gingham") {
    targetCtx.fillStyle = isDark ? "rgba(255,255,255,0.06)" : "rgba(225,29,72,0.07)";
    for (let x = 0; x < cw; x += 40) targetCtx.fillRect(x, 0, 20, ch);
    for (let y = 0; y < ch; y += 40) targetCtx.fillRect(0, y, cw, 20);
  } else if (pat === "coquette") {
    targetCtx.strokeStyle = isDark ? "#f9a8d4" : "#db2777";
    targetCtx.lineWidth = 1.6;
    targetCtx.strokeRect(14, 14, cw - 28, ch - 28);
    drawStarburst(targetCtx, 28, 28, 10);
    drawStarburst(targetCtx, cw - 28, 28, 10);
    drawStarburst(targetCtx, 28, ch - 28, 10);
    drawStarburst(targetCtx, cw - 28, ch - 28, 10);
  } else if (pat === "newspaper") {
    targetCtx.strokeStyle = inkBold;
    targetCtx.lineWidth = 1.5;
    targetCtx.strokeRect(16, 16, cw - 32, ch - 32);
    targetCtx.fillStyle = inkBold;
    targetCtx.font = "700 11px 'Space Mono', monospace";
    targetCtx.textAlign = "left";
    targetCtx.fillText("VOL. 01 // DAILY CHRONICLE", 24, 30);
    targetCtx.textAlign = "right";
    targetCtx.fillText("SPECIAL EDITION", cw - 24, 30);
  } else if (pat === "newyear") {
    const gold = isDark ? "#fbbf24" : "#b45309";
    targetCtx.strokeStyle = gold;
    targetCtx.lineWidth = 1.8;
    targetCtx.strokeRect(14, 14, cw - 28, ch - 28);
    drawStarburst(targetCtx, 34, 34, 14);
    drawStarburst(targetCtx, cw - 34, 34, 14);
    drawStarburst(targetCtx, 34, ch - 34, 12);
    drawStarburst(targetCtx, cw - 34, ch - 34, 12);
    targetCtx.fillStyle = gold;
    targetCtx.font = "700 12px 'JetBrains Mono', monospace";
    targetCtx.textAlign = "center";
    targetCtx.fillText("★ HAPPY NEW YEAR 2027 ★", cw / 2, 30);
  } else if (pat === "christmas") {
    const holly = isDark ? "#34d399" : "#15803d";
    const berry = "#e11d48";
    targetCtx.strokeStyle = holly;
    targetCtx.lineWidth = 1.6;
    targetCtx.strokeRect(14, 14, cw - 28, ch - 28);
    drawSnowflake(targetCtx, 32, 32, 11);
    drawSnowflake(targetCtx, cw - 32, 32, 11);
    drawSnowflake(targetCtx, 32, ch - 32, 11);
    drawSnowflake(targetCtx, cw - 32, ch - 32, 11);
    targetCtx.fillStyle = berry;
    targetCtx.font = "700 11px 'JetBrains Mono', monospace";
    targetCtx.textAlign = "center";
    targetCtx.fillText("SEASON'S GREETINGS • HOLIDAY EDITION", cw / 2, 29);
  } else if (pat === "eid") {
    const emerald = isDark ? "#34d399" : "#047857";
    targetCtx.strokeStyle = emerald;
    targetCtx.lineWidth = 1.6;
    targetCtx.strokeRect(14, 14, cw - 28, ch - 28);
    targetCtx.fillStyle = emerald;
    targetCtx.font = "700 11px 'JetBrains Mono', monospace";
    targetCtx.textAlign = "center";
    targetCtx.fillText("✦ EID MUBARAK • BLESSED MOMENTS ✦", cw / 2, 29);
  } else if (pat === "grad") {
    targetCtx.strokeStyle = inkBold;
    targetCtx.lineWidth = 2;
    const len = 24;
    targetCtx.beginPath();
    targetCtx.moveTo(16, 16 + len); targetCtx.lineTo(16, 16); targetCtx.lineTo(16 + len, 16);
    targetCtx.moveTo(cw - 16 - len, 16); targetCtx.lineTo(cw - 16, 16); targetCtx.lineTo(cw - 16, 16 + len);
    targetCtx.moveTo(16, ch - 16 - len); targetCtx.lineTo(16, ch - 16); targetCtx.lineTo(16 + len, ch - 16);
    targetCtx.moveTo(cw - 16 - len, ch - 16); targetCtx.lineTo(cw - 16, ch - 16); targetCtx.lineTo(cw - 16, ch - 16 - len);
    targetCtx.stroke();
    targetCtx.fillStyle = inkBold;
    targetCtx.font = "600 11px 'JetBrains Mono', monospace";
    targetCtx.textAlign = "center";
    targetCtx.fillText("CELEBRATION & MILESTONE", cw / 2, 29);
  }
  targetCtx.restore();
}

function drawCoverImage(targetCtx, img, x, y, w, h, applyFilter) {
  targetCtx.save();
  targetCtx.beginPath();
  targetCtx.rect(x, y, w, h);
  targetCtx.clip();

  if (applyFilter) targetCtx.filter = state.filter;

  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let drawW, drawH, offsetX, offsetY;

  if (imgRatio > boxRatio) {
    drawH = h;
    drawW = h * imgRatio;
    offsetX = x - (drawW - w) / 2;
    offsetY = y;
  } else {
    drawW = w;
    drawH = w / imgRatio;
    offsetX = x;
    offsetY = y - (drawH - h) / 2;
  }

  targetCtx.drawImage(img, offsetX, offsetY, drawW, drawH);
  targetCtx.restore();
}

function getPhotoDimensions() {
  if (state.ratio === "9:16") return { w: 405, h: 720 };
  if (state.ratio === "3:4") return { w: 450, h: 600 };
  if (state.ratio === "1:1") return { w: 480, h: 480 };
  return { w: 520, h: 390 };
}

function renderComposite() {
  const padTop = 44;
  const padSide = 36;
  const gap = 22;
  const footerH = 128;
  const dim = getPhotoDimensions();
  const photoW = dim.w;
  const photoH = dim.h;

  let cw, ch;
  const boxes = [];

  if (state.layout === "strip4" || state.layout === "strip3") {
    const rows = state.layout === "strip4" ? 4 : 3;
    cw = photoW + padSide * 2;
    ch = padTop + rows * photoH + (rows - 1) * gap + footerH;
    for (let r = 0; r < rows; r++) {
      boxes.push({ x: padSide, y: padTop + r * (photoH + gap), w: photoW, h: photoH });
    }
  } else if (state.layout === "grid4") {
    cw = photoW * 2 + gap + padSide * 2;
    ch = photoH * 2 + gap + padTop + footerH;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        boxes.push({
          x: padSide + c * (photoW + gap),
          y: padTop + r * (photoH + gap),
          w: photoW,
          h: photoH
        });
      }
    }
  } else {
    cw = Math.round(photoW * 1.35) + padSide * 2;
    ch = Math.round(photoH * 1.35) + padTop + footerH;
    boxes.push({ x: padSide, y: padTop, w: Math.round(photoW * 1.35), h: Math.round(photoH * 1.35) });
  }

  canvas.width = cw;
  canvas.height = ch;

  ctx.fillStyle = state.frameBg;
  ctx.fillRect(0, 0, cw, ch);
  drawFramePattern(ctx, cw, ch, boxes);

  boxes.forEach((box, idx) => {
    const img = state.photos[idx];
    if (img) {
      drawCoverImage(ctx, img, box.x, box.y, box.w, box.h, true);
    } else {
      ctx.fillStyle = state.frameBg === "#141416" || state.frameBg === "#1E293B" ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)";
      ctx.fillRect(box.x, box.y, box.w, box.h);
      ctx.fillStyle = state.frameFg;
      ctx.globalAlpha = 0.35;
      ctx.font = "500 18px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText(`0${idx + 1}`, box.x + box.w / 2, box.y + box.h / 2 + 6);
      ctx.globalAlpha = 1;
    }
  });

  const centerX = cw / 2;
  const footerStart = ch - footerH;
  ctx.fillStyle = state.frameFg;
  ctx.textAlign = "center";

  const trimmedCaption = state.caption.trim();
  if (trimmedCaption) {
    ctx.font = `600 28px ${state.captionFont}`;
    ctx.fillText(trimmedCaption, centerX, footerStart + 46);
  }

  const now = new Date();
  const dateStr = now.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).toUpperCase();

  const footerText = state.showDate ? `${dateStr}  •  NAUFALDZ PHOTOBOOTH` : "NAUFALDZ PHOTOBOOTH";
  ctx.globalAlpha = 0.72;
  ctx.font = "500 14px 'JetBrains Mono', monospace";
  ctx.fillText(footerText, centerX, trimmedCaption ? footerStart + 86 : footerStart + 66);
  ctx.globalAlpha = 1;
}

const mobTabStudio = document.getElementById("mobTabStudio");
const mobTabPrint = document.getElementById("mobTabPrint");
const studioStage = document.getElementById("studioStage");
const printStage = document.getElementById("printStage");

function switchMobileTab(target) {
  if (target === "print") {
    mobTabPrint.classList.add("active");
    mobTabStudio.classList.remove("active");
    printStage.classList.add("active-mobile");
    studioStage.classList.remove("active-mobile");
  } else {
    mobTabStudio.classList.add("active");
    mobTabPrint.classList.remove("active");
    studioStage.classList.add("active-mobile");
    printStage.classList.remove("active-mobile");
  }
}

mobTabStudio.addEventListener("click", () => switchMobileTab("studio"));
mobTabPrint.addEventListener("click", () => switchMobileTab("print"));

document.getElementById("themeToggle").addEventListener("click", () => {
  state.theme = state.theme === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", state.theme);
});

function updateShutterHintText() {
  if (state.activeRetakeIndex !== null) {
    shutterHint.textContent = `${i18n[state.lang].hint_retake} #${state.activeRetakeIndex + 1}`;
  } else if (state.shootMode === "manual") {
    shutterHint.textContent = i18n[state.lang].hint_manual;
  } else {
    shutterHint.textContent = i18n[state.lang].hint_capture;
  }
}

function updateLangTexts() {
  const dict = i18n[state.lang];
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (dict[key]) el.textContent = dict[key];
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const key = el.getAttribute("data-i18n-placeholder");
    if (dict[key]) el.placeholder = dict[key];
  });
  const toggleDateBtn = document.getElementById("toggleDateBtn");
  if (toggleDateBtn) {
    toggleDateBtn.textContent = state.showDate ? dict.date_on : dict.date_off;
  }
  updateShutterHintText();
}

document.getElementById("langToggle").addEventListener("click", () => {
  state.lang = state.lang === "id" ? "en" : "id";
  updateLangTexts();
});

const tabCamera = document.getElementById("tabCamera");
const tabLdr = document.getElementById("tabLdr");
const tabUpload = document.getElementById("tabUpload");
const ldrPanel = document.getElementById("ldrPanel");
const cameraPanel = document.getElementById("cameraPanel");
const uploadPanel = document.getElementById("uploadPanel");
const cameraActionBar = document.getElementById("cameraActionBar");
const timerControlGroup = document.getElementById("timerControlGroup");
const shootModeGroupWrapper = document.getElementById("shootModeGroupWrapper");

function setSourceMode(newMode) {
  state.mode = newMode;
  tabCamera.classList.toggle("active", newMode === "camera");
  tabLdr.classList.toggle("active", newMode === "ldr");
  tabUpload.classList.toggle("active", newMode === "upload");

  ldrPanel.classList.toggle("hidden", newMode !== "ldr");
  cameraPanel.classList.toggle("hidden", newMode === "upload");
  uploadPanel.classList.toggle("hidden", newMode !== "upload");
  cameraActionBar.classList.toggle("hidden", newMode === "upload");
  timerControlGroup.classList.toggle("hidden", newMode === "upload");
  shootModeGroupWrapper.classList.toggle("hidden", newMode === "upload");

  if (newMode !== "ldr") cleanupLdr();
  updateSlotUI();
  renderComposite();
}

tabCamera.addEventListener("click", () => setSourceMode("camera"));
tabLdr.addEventListener("click", () => setSourceMode("ldr"));
tabUpload.addEventListener("click", () => setSourceMode("upload"));

document.getElementById("createRoomBtn").addEventListener("click", createLdrRoom);
document.getElementById("joinRoomBtn").addEventListener("click", () => {
  joinLdrRoom(document.getElementById("joinCodeInput").value);
});
document.getElementById("copyLdrLinkBtn").addEventListener("click", () => {
  const url = `${window.location.origin}${window.location.pathname}?room=${state.roomCode}`;
  navigator.clipboard.writeText(url).then(() => {
    const btn = document.getElementById("copyLdrLinkBtn");
    btn.textContent = i18n[state.lang].ldr_copied;
    setTimeout(() => (btn.textContent = i18n[state.lang].ldr_copy), 1800);
  });
});
document.getElementById("leaveLdrBtn").addEventListener("click", cleanupLdr);

document.getElementById("flashToggleBtn").addEventListener("click", () => {
  state.flash = !state.flash;
  document.getElementById("flashState").textContent = state.flash ? "ON" : "OFF";
});

document.getElementById("flipCamBtn").addEventListener("click", () => {
  state.facingMode = state.facingMode === "user" ? "environment" : "user";
  startCamera();
});

document.getElementById("retryCamBtn").addEventListener("click", startCamera);

document.getElementById("shootModeGroup").addEventListener("click", (e) => {
  const btn = e.target.closest(".seg-btn");
  if (!btn) return;
  document.querySelectorAll("#shootModeGroup .seg-btn").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  state.shootMode = btn.dataset.shoot;
  updateShutterHintText();
});

document.getElementById("layoutGroup").addEventListener("click", (e) => {
  const btn = e.target.closest(".seg-btn");
  if (!btn) return;
  document.querySelectorAll("#layoutGroup .seg-btn").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  state.layout = btn.dataset.layout;
  initSlots();
});

document.getElementById("ratioGroup").addEventListener("click", (e) => {
  const btn = e.target.closest(".seg-btn");
  if (!btn) return;
  document.querySelectorAll("#ratioGroup .seg-btn").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  state.ratio = btn.dataset.ratio;
  videoWrapper.style.aspectRatio = state.ratio.replace(":", " / ");
  renderComposite();
});

document.getElementById("timerGroup").addEventListener("click", (e) => {
  const btn = e.target.closest(".seg-btn");
  if (!btn) return;
  document.querySelectorAll("#timerGroup .seg-btn").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  state.timer = Number(btn.dataset.timer);
});

document.getElementById("filterStrip").addEventListener("click", (e) => {
  const btn = e.target.closest(".filter-chip");
  if (!btn) return;
  document.querySelectorAll(".filter-chip").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  state.filter = btn.dataset.filter;
  state.filterName = btn.textContent.toUpperCase();
  video.style.filter = state.filter;
  remoteEls.forEach((el) => (el.style.filter = state.filter));
  document.getElementById("filterLabelHud").textContent = `FILTER: ${state.filterName}`;
  updateSlotUI();
  renderComposite();
});

shutterBtn.addEventListener("click", handleShutterSession);

document.getElementById("resetAllBtn").addEventListener("click", () => {
  state.photos.fill(null);
  state.activeRetakeIndex = null;
  updateLangTexts();
  updateSlotUI();
  renderComposite();
});

document.getElementById("frameSwatches").addEventListener("click", (e) => {
  const btn = e.target.closest(".swatch");
  if (!btn) return;
  document.querySelectorAll(".swatch").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  state.frameBg = btn.dataset.bg;
  state.frameFg = btn.dataset.fg;
  renderComposite();
});

document.getElementById("patternGroup").addEventListener("click", (e) => {
  const btn = e.target.closest(".filter-chip");
  if (!btn) return;
  document.querySelectorAll("#patternGroup .filter-chip").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  state.framePattern = btn.dataset.pattern;
  renderComposite();
});

document.getElementById("toggleDateBtn").addEventListener("click", () => {
  state.showDate = !state.showDate;
  updateLangTexts();
  renderComposite();
});

document.getElementById("captionInput").addEventListener("input", (e) => {
  state.caption = e.target.value;
  renderComposite();
});

document.getElementById("fontSelector").addEventListener("click", (e) => {
  const btn = e.target.closest(".font-btn");
  if (!btn) return;
  document.querySelectorAll(".font-btn").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  state.captionFont = btn.dataset.font;
  renderComposite();
});

function downloadImage(mime, ext) {
  const link = document.createElement("a");
  link.download = `naufaldz-photobooth-${Date.now()}.${ext}`;
  link.href = canvas.toDataURL(mime, 0.94);
  link.click();
}

document.getElementById("downloadPngBtn").addEventListener("click", () => downloadImage("image/png", "png"));
document.getElementById("downloadJpgBtn").addEventListener("click", () => downloadImage("image/jpeg", "jpg"));

document.getElementById("shareBtn").addEventListener("click", () => {
  canvas.toBlob(async (blob) => {
    if (!blob) return;
    const file = new File([blob], "naufaldz-photobooth.png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: "Naufaldz Photobooth"
        });
      } catch (err) {}
    } else {
      downloadImage("image/png", "png");
    }
  }, "image/png");
});

// AR VIRTUAL MAKEUP & FACE EFFECTS (MEDIAPIPE TASKS-VISION)
let faceLandmarker = null;
let arLoopRunning = false;

async function initFaceLandmarker() {
  if (faceLandmarker) return;
  const hud = document.getElementById("filterLabelHud");
  const prevHud = hud ? hud.textContent : "";
  if (hud) hud.textContent = "LOADING AR MODEL...";

  try {
    const proto = ["https", "://"].join("");
    const hostJs = ["cdn", "jsdelivr", "net"].join(".");
    const pkg = "/npm/@mediapipe/tasks-vision@0.10.14";
    const cdn = proto + hostJs + pkg;

    const visionMod = await import(cdn);
    const fileset = await visionMod.FilesetResolver.forVisionTasks(cdn + "/wasm");

    const hostModel = ["storage", "googleapis", "com"].join(".");
    const pathModel = "/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
    const modelUrl = proto + hostModel + pathModel;

    faceLandmarker = await visionMod.FaceLandmarker.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath: modelUrl,
        delegate: "GPU"
      },
      runningMode: "VIDEO",
      numFaces: 2
    });
  } catch (e) {
    console.error("AR Face error:", e);
  } finally {
    if (hud) hud.textContent = prevHud || `FILTER: ${state.filterName}`;
  }
}

function drawPolygon(c, pts, indices, w, h, mirror) {
  c.beginPath();
  indices.forEach((idx, i) => {
    const pt = pts[idx];
    const x = mirror ? (1 - pt.x) * w : pt.x * w;
    const y = pt.y * h;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  });
  c.closePath();
}

function renderArEffects(landmarks, c, w, h, mirror) {
  const fx = state.arEffect;
  if (fx === "none") return;

  const OUTER_LIPS = new Array(61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185);
  const INNER_LIPS = new Array(78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191);
  const FACE_OVAL = new Array(10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109);
  const LEFT_EYE_HOLE = new Array(33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7);
  const RIGHT_EYE_HOLE = new Array(263, 466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249);

  const getPt = (idx) => ({
    x: mirror ? (1 - landmarks[idx].x) * w : landmarks[idx].x * w,
    y: landmarks[idx].y * h
  });

  const leftEye = getPt(33);
  const rightEye = getPt(263);
  const leftIris = getPt(468) || getPt(159);
  const rightIris = getPt(473) || getPt(386);
  const eyeDist = Math.hypot(rightEye.x - leftEye.x, rightEye.y - leftEye.y);
  const angle = Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x);
  const forehead = getPt(10);
  const nose = getPt(1);
  const upperLip = getPt(13);
  const lowerLip = getPt(14);
  const leftCheek = getPt(116);
  const rightCheek = getPt(345);
  const mouthOpen = Math.hypot(lowerLip.x - upperLip.x, lowerLip.y - upperLip.y) > eyeDist * 0.16;

  // Penghalus kulit selektif (mata & bibir dilubangi agar tetap 100% tajam alami)
  const applyNaturalSkin = (blurPx, smoothAlpha, lightColor) => {
    c.save();
    c.beginPath();
    FACE_OVAL.forEach((idx, i) => {
      const pt = getPt(idx);
      if (i === 0) c.moveTo(pt.x, pt.y);
      else c.lineTo(pt.x, pt.y);
    });
    c.closePath();

    [LEFT_EYE_HOLE, RIGHT_EYE_HOLE, OUTER_LIPS].forEach((hole) => {
      hole.forEach((idx, i) => {
        const pt = getPt(idx);
        if (i === 0) c.moveTo(pt.x, pt.y);
        else c.lineTo(pt.x, pt.y);
      });
      c.closePath();
    });
    c.clip("evenodd");

    c.filter = `blur(${blurPx}px) brightness(1.05) contrast(0.97)`;
    c.globalAlpha = smoothAlpha;
    if (mirror) {
      c.translate(w, 0);
      c.scale(-1, 1);
      c.drawImage(video, 0, 0, w, h);
    } else {
      c.drawImage(video, 0, 0, w, h);
    }
    c.restore();

    if (lightColor) {
      c.save();
      c.globalCompositeOperation = "soft-light";
      c.fillStyle = lightColor;
      drawPolygon(c, landmarks, FACE_OVAL, w, h, mirror);
      c.fill();
      c.restore();
    }
  };

  // Rona tipis menyatu tanpa kesan dempul
  const applySubtleTint = (lipColor, blushColor) => {
    c.save();
    c.globalCompositeOperation = "multiply";
    if (lipColor) {
      c.fillStyle = lipColor;
      drawPolygon(c, landmarks, OUTER_LIPS, w, h, mirror);
      drawPolygon(c, landmarks, INNER_LIPS, w, h, mirror);
      c.fill("evenodd");
    }
    if (blushColor) {
      [leftCheek, rightCheek].forEach((ck) => {
        const grad = c.createRadialGradient(ck.x, ck.y, 2, ck.x, ck.y, eyeDist * 0.45);
        grad.addColorStop(0, blushColor);
        grad.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = grad;
        c.beginPath();
        c.arc(ck.x, ck.y, eyeDist * 0.45, 0, Math.PI * 2);
        c.fill();
      });
    }
    c.restore();
  };

  if (fx === "glass_skin") {
    applyNaturalSkin(5.5, 0.5, "rgba(255, 250, 246, 0.25)");
    // Dewy highlight tipis di tulang pipi & ujung hidung
    c.save();
    c.globalCompositeOperation = "screen";
    [leftCheek, rightCheek, nose].forEach((pt) => {
      const g = c.createRadialGradient(pt.x, pt.y - 4, 1, pt.x, pt.y - 4, eyeDist * 0.24);
      g.addColorStop(0, "rgba(255, 255, 255, 0.16)");
      g.addColorStop(1, "rgba(255, 255, 255, 0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(pt.x, pt.y - 4, eyeDist * 0.24, 0, Math.PI * 2);
      c.fill();
    });
    c.restore();
  } else if (fx === "ring_light") {
    applyNaturalSkin(5, 0.48, "rgba(255, 246, 238, 0.36)");
    c.save();
    c.fillStyle = "rgba(255, 255, 255, 0.78)";
    [leftIris, rightIris].forEach((ir) => {
      c.beginPath();
      c.arc(ir.x - 1.5, ir.y - 1.5, Math.max(1.5, eyeDist * 0.02), 0, Math.PI * 2);
      c.fill();
    });
    c.restore();
  } else if (fx === "sunkissed") {
    applyNaturalSkin(4.5, 0.44, "rgba(255, 232, 210, 0.3)");
    applySubtleTint("rgba(215, 115, 95, 0.16)", "rgba(235, 130, 95, 0.15)");
  } else if (fx === "rosy_mlbb") {
    applyNaturalSkin(4.5, 0.45, "rgba(255, 242, 244, 0.26)");
    applySubtleTint("rgba(218, 98, 118, 0.19)", "rgba(236, 120, 140, 0.14)");
  } else if (fx === "peach_mist") {
    applyNaturalSkin(4.8, 0.46, "rgba(255, 236, 222, 0.32)");
    applySubtleTint("rgba(232, 122, 104, 0.17)", "rgba(244, 145, 118, 0.15)");
  } else if (fx === "prikitiw") {
    if (!window.suleHeadImg) {
      window.suleHeadImg = new Image();
      window.suleHeadImg.src = "sule.jpg";
    }
    const sImg = window.suleHeadImg;
    if (sImg.complete && sImg.naturalWidth > 0) {
      const faceCenter = getPt(168);
      const headW = eyeDist * 3.15;
      const headH = headW * (sImg.naturalHeight / sImg.naturalWidth);

      c.save();
      c.translate(faceCenter.x, faceCenter.y + eyeDist * 0.25);
      c.rotate(angle);
      c.drawImage(sImg, -headW / 2, -headH * 0.44, headW, headH);
      c.restore();
    }

    if (mouthOpen) {
      c.save();
      const bx = rightCheek.x + eyeDist * 0.65;
      const by = rightCheek.y - eyeDist * 0.25;
      c.fillStyle = "#facc15";
      c.strokeStyle = "#18181b";
      c.lineWidth = 3;
      c.font = `800 ${Math.round(eyeDist * 0.36)}px 'Plus Jakarta Sans', sans-serif`;
      c.textAlign = "center";
      c.strokeText("PRIKITIW!", bx, by);
      c.fillText("PRIKITIW!", bx, by);
      c.restore();
    }
  } else if (fx === "ny2027") {
    c.save();
    c.translate((leftEye.x + rightEye.x) / 2, (leftEye.y + rightEye.y) / 2);
    c.rotate(angle);
    c.strokeStyle = "#fbbf24";
    c.fillStyle = "rgba(251, 191, 36, 0.2)";
    c.lineWidth = Math.max(3, eyeDist * 0.045);
    const r = eyeDist * 0.34;
    c.beginPath();
    c.arc(-eyeDist * 0.5, 0, r, 0, Math.PI * 2);
    c.arc(eyeDist * 0.5, 0, r, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = "#fbbf24";
    c.font = `800 ${Math.round(eyeDist * 0.36)}px 'JetBrains Mono', monospace`;
    c.textAlign = "center";
    c.fillText("20   27", 0, eyeDist * 0.12);
    c.restore();
  } else if (fx === "puppy") {
    c.save();
    c.translate(forehead.x, forehead.y - eyeDist * 0.25);
    c.rotate(angle);
    c.fillStyle = "#92400e";
    c.beginPath();
    c.ellipse(-eyeDist * 0.78, eyeDist * 0.15, eyeDist * 0.22, eyeDist * 0.45, 0.35, 0, Math.PI * 2);
    c.ellipse(eyeDist * 0.78, eyeDist * 0.15, eyeDist * 0.22, eyeDist * 0.45, -0.35, 0, Math.PI * 2);
    c.fill();
    c.restore();

    c.fillStyle = "#27272a";
    c.beginPath();
    c.ellipse(nose.x, nose.y, eyeDist * 0.14, eyeDist * 0.1, 0, 0, Math.PI * 2);
    c.fill();

    if (mouthOpen) {
      c.fillStyle = "#fb7185";
      c.beginPath();
      c.ellipse(lowerLip.x, lowerLip.y + eyeDist * 0.16, eyeDist * 0.15, eyeDist * 0.22, 0, 0, Math.PI * 2);
      c.fill();
    }
  }
}

function startArRenderLoop() {
  if (arLoopRunning) return;
  arLoopRunning = true;
  const arCanvas = document.getElementById("arCanvas");
  const arCtx = arCanvas ? arCanvas.getContext("2d") : null;

  const tick = () => {
    if (arCanvas && arCtx && video.videoWidth > 0) {
      if (arCanvas.width !== video.videoWidth || arCanvas.height !== video.videoHeight) {
        arCanvas.width = video.videoWidth;
        arCanvas.height = video.videoHeight;
      }
      arCtx.clearRect(0, 0, arCanvas.width, arCanvas.height);

      if (state.arEffect !== "none" && faceLandmarker && video.readyState >= 2) {
        try {
          const res = faceLandmarker.detectForVideo(video, performance.now());
          if (res && res.faceLandmarks) {
            res.faceLandmarks.forEach((lm) => {
              renderArEffects(lm, arCtx, arCanvas.width, arCanvas.height, state.facingMode === "user");
            });
          }
        } catch (e) {}
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

const arStripEl = document.getElementById("arStrip");
if (arStripEl) {
  arStripEl.addEventListener("click", async (e) => {
    const btn = e.target.closest(".filter-chip");
    if (!btn) return;
    document.querySelectorAll("#arStrip .filter-chip").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.arEffect = btn.dataset.ar;
    if (state.arEffect !== "none") {
      await initFaceLandmarker();
      startArRenderLoop();
    }
  });
}
