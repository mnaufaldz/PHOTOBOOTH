const state = {
  lang: "id",
  theme: "dark",
  mode: "camera",
  layout: "strip4",
  ratio: "4:3",
  timer: 3,
  flash: true,
  facingMode: "user",
  filter: "none",
  filterName: "NORMAL",
  frameBg: "#FFFFFF",
  frameFg: "#18181B",
  framePattern: "solid",
  caption: "",
  captionFont: "'Plus Jakarta Sans', sans-serif",
  photos: [null, null, null, null],
  isCapturing: false,
  stream: null,
  activeRetakeIndex: null
};

const i18n = {
  id: {
    mode_camera: "Kamera Langsung",
    mode_upload: "Unggah Galeri",
    cam_denied: "Akses kamera tidak aktif atau ditolak. Izinkan kamera di browser atau gunakan mode Unggah Galeri.",
    retry_cam: "Aktifkan Kamera",
    upload_title: "Pilih foto dari perangkat",
    upload_sub: "Bisa pilih beberapa foto sekaligus sesuai jumlah slot layout",
    choose_files: "Pilih File Foto",
    label_layout: "Layout",
    label_ratio: "Rasio Foto",
    label_timer: "Timer",
    label_filter: "Filter Kamera",
    btn_reset: "Reset Sesi",
    hint_capture: "MULAI SESI",
    hint_retake: "ULANG SLOT",
    label_slots: "Slot Foto (Klik slot untuk ulangi / ganti)",
    preview_title: "Pratinjau Hasil Cetak",
    label_frame: "Warna Kertas Bingkai",
    label_pattern: "Motif Bingkai",
    pat_solid: "Polos",
    label_caption: "Teks Caption (Opsional)",
    ph_caption: "Tulis catatan singkat...",
    dl_png: "Unduh PNG",
    dl_jpg: "Unduh JPG"
  },
  en: {
    mode_camera: "Live Camera",
    mode_upload: "Upload Gallery",
    cam_denied: "Camera is inactive or blocked. Allow browser permission or switch to Upload Gallery.",
    retry_cam: "Enable Camera",
    upload_title: "Select photos from device",
    upload_sub: "Select multiple photos at once to fill the layout slots",
    choose_files: "Choose Photos",
    label_layout: "Layout",
    label_ratio: "Photo Ratio",
    label_timer: "Timer",
    label_filter: "Camera Filter",
    btn_reset: "Reset Session",
    hint_capture: "START SESSION",
    hint_retake: "RETAKE SLOT",
    label_slots: "Photo Slots (Click any slot to retake / replace)",
    preview_title: "Print Preview",
    label_frame: "Frame Paper Color",
    label_pattern: "Frame Pattern",
    pat_solid: "Solid",
    label_caption: "Caption Text (Optional)",
    ph_caption: "Write a short note...",
    dl_png: "Download PNG",
    dl_jpg: "Download JPG"
  }
};

const video = document.getElementById("videoPreview");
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
      video: { facingMode: state.facingMode, width: { ideal: 1280 }, height: { ideal: 960 } },
      audio: false
    });
    state.stream = stream;
    video.srcObject = stream;
    video.classList.toggle("mirrored", state.facingMode === "user");
    fallback.classList.add("hidden");
    recDot.classList.add("live");
    recStatus.textContent = "LIVE";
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

function captureVideoFrame() {
  const temp = document.createElement("canvas");
  const vw = video.videoWidth || 1280;
  const vh = video.videoHeight || 960;
  temp.width = vw;
  temp.height = vh;
  const tctx = temp.getContext("2d");

  if (state.facingMode === "user") {
    tctx.translate(vw, 0);
    tctx.scale(-1, 1);
  }
  tctx.drawImage(video, 0, 0, vw, vh);

  const img = new Image();
  img.src = temp.toDataURL("image/png");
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

  const targetIndices = [];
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
  }

  for (const idx of targetIndices) {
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
  updateLangTexts();
}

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

function drawFramePattern(targetCtx, cw, ch) {
  if (state.framePattern === "solid") return;

  targetCtx.save();
  const isDarkFrame = state.frameBg === "#141416" || state.frameBg === "#1E293B";
  targetCtx.fillStyle = isDarkFrame ? "rgba(255, 255, 255, 0.14)" : "rgba(24, 24, 27, 0.12)";
  targetCtx.strokeStyle = isDarkFrame ? "rgba(255, 255, 255, 0.1)" : "rgba(24, 24, 27, 0.08)";

  if (state.framePattern === "polkadot") {
    const spacing = 34;
    const radius = 4.5;
    for (let y = 18; y < ch; y += spacing) {
      const rowOffset = (Math.floor(y / spacing) % 2) * (spacing / 2);
      for (let x = 18 + rowOffset; x < cw; x += spacing) {
        targetCtx.beginPath();
        targetCtx.arc(x, y, radius, 0, Math.PI * 2);
        targetCtx.fill();
      }
    }
  } else if (state.framePattern === "grid") {
    const step = 28;
    targetCtx.lineWidth = 1;
    for (let x = 0; x <= cw; x += step) {
      targetCtx.beginPath();
      targetCtx.moveTo(x, 0);
      targetCtx.lineTo(x, ch);
      targetCtx.stroke();
    }
    for (let y = 0; y <= ch; y += step) {
      targetCtx.beginPath();
      targetCtx.moveTo(0, y);
      targetCtx.lineTo(cw, y);
      targetCtx.stroke();
    }
  } else if (state.framePattern === "film") {
    targetCtx.fillStyle = isDarkFrame ? "rgba(255, 255, 255, 0.85)" : "rgba(24, 24, 27, 0.75)";
    const holeW = 12;
    const holeH = 18;
    const stepY = 34;
    for (let y = 20; y < ch - 20; y += stepY) {
      targetCtx.fillRect(10, y, holeW, holeH);
      targetCtx.fillRect(cw - 10 - holeW, y, holeW, holeH);
    }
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
  const pad = 36;
  const gap = 22;
  const footerH = 128;
  const dim = getPhotoDimensions();
  const photoW = dim.w;
  const photoH = dim.h;

  let cw, ch;
  const boxes = [];

  if (state.layout === "strip4" || state.layout === "strip3") {
    const rows = state.layout === "strip4" ? 4 : 3;
    cw = photoW + pad * 2;
    ch = pad + rows * photoH + (rows - 1) * gap + footerH;
    for (let r = 0; r < rows; r++) {
      boxes.push({ x: pad, y: pad + r * (photoH + gap), w: photoW, h: photoH });
    }
  } else if (state.layout === "grid4") {
    cw = photoW * 2 + gap + pad * 2;
    ch = photoH * 2 + gap + pad + footerH;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        boxes.push({
          x: pad + c * (photoW + gap),
          y: pad + r * (photoH + gap),
          w: photoW,
          h: photoH
        });
      }
    }
  } else {
    cw = Math.round(photoW * 1.35) + pad * 2;
    ch = Math.round(photoH * 1.35) + pad + footerH;
    boxes.push({ x: pad, y: pad, w: Math.round(photoW * 1.35), h: Math.round(photoH * 1.35) });
  }

  canvas.width = cw;
  canvas.height = ch;

  ctx.fillStyle = state.frameBg;
  ctx.fillRect(0, 0, cw, ch);
  drawFramePattern(ctx, cw, ch);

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

  ctx.globalAlpha = 0.72;
  ctx.font = "500 14px 'JetBrains Mono', monospace";
  ctx.fillText(`${dateStr}  •  NAUFALDZ PHOTOBOOTH`, centerX, trimmedCaption ? footerStart + 86 : footerStart + 66);
  ctx.globalAlpha = 1;
}

document.getElementById("themeToggle").addEventListener("click", () => {
  state.theme = state.theme === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", state.theme);
});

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
}

document.getElementById("langToggle").addEventListener("click", () => {
  state.lang = state.lang === "id" ? "en" : "id";
  updateLangTexts();
});

const tabCamera = document.getElementById("tabCamera");
const tabUpload = document.getElementById("tabUpload");
const cameraPanel = document.getElementById("cameraPanel");
const uploadPanel = document.getElementById("uploadPanel");
const cameraActionBar = document.getElementById("cameraActionBar");
const timerControlGroup = document.getElementById("timerControlGroup");

tabCamera.addEventListener("click", () => {
  state.mode = "camera";
  tabCamera.classList.add("active");
  tabUpload.classList.remove("active");
  cameraPanel.classList.remove("hidden");
  uploadPanel.classList.add("hidden");
  cameraActionBar.classList.remove("hidden");
  timerControlGroup.classList.remove("hidden");
  updateSlotUI();
  renderComposite();
});

tabUpload.addEventListener("click", () => {
  state.mode = "upload";
  tabUpload.classList.add("active");
  tabCamera.classList.remove("active");
  uploadPanel.classList.remove("hidden");
  cameraPanel.classList.add("hidden");
  cameraActionBar.classList.add("hidden");
  timerControlGroup.classList.add("hidden");
  updateSlotUI();
  renderComposite();
});

document.getElementById("flashToggleBtn").addEventListener("click", () => {
  state.flash = !state.flash;
  document.getElementById("flashState").textContent = state.flash ? "ON" : "OFF";
});

document.getElementById("flipCamBtn").addEventListener("click", () => {
  state.facingMode = state.facingMode === "user" ? "environment" : "user";
  startCamera();
});

document.getElementById("retryCamBtn").addEventListener("click", startCamera);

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
  const wrapper = document.querySelector(".video-wrapper");
  if (wrapper) wrapper.style.aspectRatio = state.ratio.replace(":", " / ");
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
  const btn = e.target.closest(".seg-btn");
  if (!btn) return;
  document.querySelectorAll("#patternGroup .seg-btn").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  state.framePattern = btn.dataset.pattern;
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

initSlots();
startCamera();
