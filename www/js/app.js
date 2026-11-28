// SattuReels v3.0 - Developed by Deep Das
// 100% Live RapidAPI Instagram Scraper Integration (No Demo Videos)

const DEFAULT_CONFIG = {
  host: "instagram-scraper-api14.p.rapidapi.com",
  apiKey: "366d992daamshdc0d7907fb508bap14c6dbjsnca96952cce55",
  endpoint: "",
  mode: "dark"
};

const STATE = {
  reels: [],
  currentQuery: "instagram",
  muted: true,
  likedIds: new Set(JSON.parse(localStorage.getItem("sattureels_likes") || "[]")),
  downloads: JSON.parse(localStorage.getItem("sattureels_downloads") || "[]"),
  config: JSON.parse(localStorage.getItem("sattureels_config_v30") || JSON.stringify(DEFAULT_CONFIG))
};

let observer = null;

document.addEventListener("DOMContentLoaded", () => {
  applyMode(STATE.config.mode || "dark");
  hydrateSettingsForm();
  bindNavigation();
  bindTopBar();
  bindSearch();
  bindDownloads();
  bindSettings();
  bindModal();

  loadLiveReels(STATE.currentQuery);
  renderDownloads();

  setTimeout(() => {
    document.getElementById("splash-screen")?.classList.add("fade-out");
  }, 1000);
});

// --- Black & White Mode ---
function applyMode(mode) {
  const isLight = mode === "light";
  document.body.classList.toggle("mode-light", isLight);
  document.body.classList.toggle("mode-dark", !isLight);
  document.getElementById("icon-sun").style.display = isLight ? "none" : "block";
  document.getElementById("icon-moon").style.display = isLight ? "block" : "none";
  document.getElementById("btn-theme-toggle-2").textContent = isLight ? "Dark Mode" : "White Mode";
  document.getElementById("btn-set-dark").classList.toggle("active", !isLight);
  document.getElementById("btn-set-light").classList.toggle("active", isLight);
}

function toggleMode() {
  STATE.config.mode = STATE.config.mode === "light" ? "dark" : "light";
  localStorage.setItem("sattureels_config_v30", JSON.stringify(STATE.config));
  applyMode(STATE.config.mode);
  showToast(STATE.config.mode === "light" ? "White Mode" : "Dark Mode");
}

function bindNavigation() {
  document.querySelectorAll(".nav-item").forEach(btn => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });
}

function switchView(viewId) {
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach(b => b.classList.remove("active"));
  document.getElementById(viewId)?.classList.add("active");
  document.querySelector(`.nav-item[data-view="${viewId}"]`)?.classList.add("active");
  if (viewId !== "view-reels") pauseAllReels();
  else playVisibleReel();
  if (viewId === "view-search") renderExploreGrid(STATE.reels);
}

function bindTopBar() {
  document.getElementById("btn-theme-toggle").addEventListener("click", toggleMode);
  document.getElementById("btn-theme-toggle-2").addEventListener("click", toggleMode);
  document.getElementById("btn-refresh-feed").addEventListener("click", () => loadLiveReels(STATE.currentQuery));
  document.getElementById("btn-mute-global").addEventListener("click", () => {
    STATE.muted = !STATE.muted;
    document.getElementById("icon-sound-on").style.display = STATE.muted ? "none" : "block";
    document.getElementById("icon-sound-off").style.display = STATE.muted ? "block" : "none";
    document.querySelectorAll(".reel-video").forEach(v => { v.muted = STATE.muted; });
    showToast(STATE.muted ? "Muted" : "Sound On");
  });
}

// --- Smart RapidAPI Fetcher (Auto-detects common Instagram Scraper endpoints) ---
async function loadLiveReels(query = "instagram", isTest = false) {
  const cleanQ = (query || "instagram").replace(/^[@#]/, "").trim();
  STATE.currentQuery = cleanQ;

  const container = document.getElementById("reels-container");
  const badge = document.getElementById("mode-badge");
  const logBox = document.getElementById("api-status-log");

  container.innerHTML = `<div class="loading-screen"><div class="spinner"></div><p>Loading live Reels for <strong>@${escapeHtml(cleanQ)}</strong>...</p></div>`;
  badge.textContent = "Loading...";

  const host = (STATE.config.host || DEFAULT_CONFIG.host).trim();
  const key = (STATE.config.apiKey || DEFAULT_CONFIG.apiKey).trim();
  const customPath = (STATE.config.endpoint || "").trim();

  const candidatePaths = customPath
    ? [customPath.replace("{q}", encodeURIComponent(cleanQ))]
    : [
        `/v1/reels?username_or_id_or_url=${encodeURIComponent(cleanQ)}`,
        `/reels?username=${encodeURIComponent(cleanQ)}`,
        `/user/reels?username=${encodeURIComponent(cleanQ)}`,
        `/v1/posts?username_or_id_or_url=${encodeURIComponent(cleanQ)}`,
        `/hashtag/reels?hashtag=${encodeURIComponent(cleanQ)}`
      ];

  let lastError = "No response";
  let parsedReels = [];
  let workingEndpoint = "";

  for (const path of candidatePaths) {
    const url = path.startsWith("http") ? path : `https://${host}${path}`;
    try {
      const res = await fetch(url, {
        method: "GET",
        headers: {
          "x-rapidapi-host": host,
          "x-rapidapi-key": key,
          "Accept": "application/json"
        }
      });

      const rawText = await res.text();
      if (isTest && logBox) {
        logBox.classList.remove("hidden");
        logBox.textContent = `GET ${path}
HTTP ${res.status}
${rawText.slice(0, 300)}`;
      }

      if (!res.ok) {
        lastError = `HTTP ${res.status} on ${path}: ${rawText.slice(0, 120)}`;
        continue;
      }

      const json = JSON.parse(rawText);
      const extracted = extractReelsFromAnyJson(json, cleanQ);
      if (extracted.length > 0) {
        parsedReels = extracted;
        workingEndpoint = path;
        break;
      } else {
        lastError = `HTTP 200 on ${path}, but 0 MP4 videos found.`;
      }
    } catch (err) {
      lastError = `${path}: ${err.message}`;
    }
  }

  if (parsedReels.length > 0) {
    STATE.reels = parsedReels;
    badge.textContent = "Live Reels";
    renderReels(STATE.reels);
    renderExploreGrid(STATE.reels);
    showToast(`Loaded ${parsedReels.length} Live Reels!`);
    if (isTest && logBox) {
      logBox.classList.remove("hidden");
      logBox.textContent = `SUCCESS! Endpoint: ${workingEndpoint}
Loaded ${parsedReels.length} live Reels.`;
    }
  } else {
    badge.textContent = "API Error";
    container.innerHTML = `
      <div class="loading-screen">
        <p style="font-weight:700; color:#fff;">Could not load live Reels</p>
        <p style="font-size:12.5px; color:#aaa;">${escapeHtml(lastError)}</p>
        <button class="btn-primary-sm" onclick="switchView('view-settings')">Check RapidAPI Settings</button>
      </div>`;
    showGuidanceModal(
      "RapidAPI Endpoint Check",
      lastError,
      "Agar aapka RapidAPI key subscribe hai, toh RapidAPI dashboard se exact Reels endpoint path copy karke Settings -> Reels Endpoint Path mein paste kar dein.",
      true
    );
  }
}

// Recursively extracts playable Instagram Reel video objects from any RapidAPI JSON shape
function extractReelsFromAnyJson(data, fallbackCreator) {
  const results = [];
  const seenUrls = new Set();

  function walk(node) {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }

    const videoUrl =
      node.video_url ||
      node.videoUrl ||
      node.video_versions?.[0]?.url ||
      node.media?.video_url ||
      node.media?.video_versions?.[0]?.url;

    if (typeof videoUrl === "string" && videoUrl.startsWith("http") && !seenUrls.has(videoUrl)) {
      seenUrls.add(videoUrl);
      results.push({
        id: String(node.id || node.pk || node.code || `ig-${results.length}`),
        creator: node.user?.username || node.owner?.username || node.media?.user?.username || fallbackCreator,
        caption: node.caption?.text || (typeof node.caption === "string" ? node.caption : "") || node.media?.caption?.text || "Instagram Reel",
        audio: node.clips_metadata?.music_info?.music_asset_info?.title || node.music?.title || "Original Audio",
        likes: Number(node.like_count || node.media?.like_count || node.likes || 0),
        videoUrl
      });
      return;
    }

    Object.values(node).forEach(val => {
      if (val && typeof val === "object") walk(val);
    });
  }

  walk(data);
  return results;
}

// --- Render Reels ---
function renderReels(reels) {
  const container = document.getElementById("reels-container");
  container.innerHTML = "";

  reels.forEach((reel, index) => {
    const isLiked = STATE.likedIds.has(reel.id);
    const slide = document.createElement("article");
    slide.className = "reel-slide";
    slide.dataset.index = index;

    slide.innerHTML = `
      <video class="reel-video" src="${escapeHtml(reel.videoUrl)}" playsinline webkit-playsinline loop ${STATE.muted ? "muted" : ""} preload="metadata"></video>
      <div class="reel-gradient-bottom"></div>
      <div class="play-indicator"><svg viewBox="0 0 24 24" width="32" height="32" fill="white"><polygon points="8 5 19 12 8 19 8 5"></polygon></svg></div>
      <div class="heart-burst"><svg viewBox="0 0 24 24" width="88" height="88" fill="#ff3040"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg></div>

      <div class="reel-actions">
        <button class="action-item btn-like ${isLiked ? "liked" : ""}">
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
          </svg>
          <span class="like-count">${formatCount(reel.likes + (isLiked ? 1 : 0))}</span>
        </button>

        <button class="action-item btn-download">
          <div class="action-download-pill">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
          </div>
          <span>MP4</span>
        </button>

        <button class="action-item btn-share">
          <svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="22" y1="2" x2="11" y2="13"></line>
            <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
          </svg>
          <span>Share</span>
        </button>
      </div>

      <div class="reel-meta">
        <div class="creator-row">
          <div class="creator-avatar">${escapeHtml(reel.creator.charAt(0).toUpperCase())}</div>
          <span class="creator-name">@${escapeHtml(reel.creator)}</span>
        </div>
        <p class="reel-caption">${escapeHtml(reel.caption)}</p>
        <div class="audio-pill"><span>&#9835;</span><span>${escapeHtml(reel.audio)}</span></div>
      </div>

      <div class="reel-progress"><div class="reel-progress-fill"></div></div>
    `;

    const video = slide.querySelector(".reel-video");
    const playIndicator = slide.querySelector(".play-indicator");
    const heartBurst = slide.querySelector(".heart-burst");
    const progressFill = slide.querySelector(".reel-progress-fill");

    video.addEventListener("timeupdate", () => {
      if (video.duration) progressFill.style.width = `${(video.currentTime / video.duration) * 100}%`;
    });

    let lastTap = 0;
    video.addEventListener("click", () => {
      const now = Date.now();
      if (now - lastTap < 280) {
        heartBurst.classList.remove("animate");
        void heartBurst.offsetWidth;
        heartBurst.classList.add("animate");
        if (!STATE.likedIds.has(reel.id)) toggleLike(reel, slide.querySelector(".btn-like"));
      } else {
        if (video.paused) { video.play().catch(() => {}); playIndicator.classList.remove("visible"); }
        else { video.pause(); playIndicator.classList.add("visible"); }
      }
      lastTap = now;
    });

    slide.querySelector(".btn-like").addEventListener("click", e => toggleLike(reel, e.currentTarget));
    slide.querySelector(".btn-download").addEventListener("click", () => downloadReelMp4(reel));
    slide.querySelector(".btn-share").addEventListener("click", () => shareReel(reel));
    container.appendChild(slide);
  });

  setupAutoplayObserver();
}

function setupAutoplayObserver() {
  if (observer) observer.disconnect();
  const container = document.getElementById("reels-container");
  observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      const video = entry.target.querySelector(".reel-video");
      if (!video) return;
      if (entry.isIntersecting && entry.intersectionRatio >= 0.7) {
        video.muted = STATE.muted;
        video.play().catch(() => {});
      } else {
        video.pause();
        video.currentTime = 0;
      }
    });
  }, { root: container, threshold: 0.7 });
  document.querySelectorAll(".reel-slide").forEach(s => observer.observe(s));
}

function pauseAllReels() { document.querySelectorAll(".reel-video").forEach(v => v.pause()); }
function playVisibleReel() { document.querySelector(".reel-slide .reel-video")?.play().catch(() => {}); }

function toggleLike(reel, btn) {
  if (STATE.likedIds.has(reel.id)) { STATE.likedIds.delete(reel.id); btn.classList.remove("liked"); }
  else { STATE.likedIds.add(reel.id); btn.classList.add("liked"); }
  localStorage.setItem("sattureels_likes", JSON.stringify([...STATE.likedIds]));
  btn.querySelector(".like-count").textContent = formatCount(reel.likes + (STATE.likedIds.has(reel.id) ? 1 : 0));
}

async function downloadReelMp4(reel) {
  showToast("Saving MP4 to Gallery...");
  const filename = `SattuReels_${reel.creator}_${Date.now()}.mp4`;

  if (!STATE.downloads.find(d => d.id === reel.id)) {
    STATE.downloads.unshift({ ...reel, savedAt: new Date().toLocaleString() });
    localStorage.setItem("sattureels_downloads", JSON.stringify(STATE.downloads));
    renderDownloads();
  }

  try {
    const res = await fetch(reel.videoUrl);
    if (!res.ok) throw new Error("CORS");
    const blob = await res.blob();
    const mp4Blob = new Blob([blob], { type: "video/mp4" });
    const blobUrl = URL.createObjectURL(mp4Blob);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 6000);
    showToast("MP4 Saved!");
  } catch (_) {
    const a = document.createElement("a");
    a.href = reel.videoUrl;
    a.download = filename;
    a.target = "_blank";
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast("Opened MP4 download");
  }
}

async function shareReel(reel) {
  if (navigator.share) {
    try { await navigator.share({ title: `SattuReels - @${reel.creator}`, url: reel.videoUrl }); return; } catch (_) {}
  }
  try { await navigator.clipboard.writeText(reel.videoUrl); showToast("Link copied!"); } catch (_) {}
}

function bindSearch() {
  const input = document.getElementById("search-input");
  document.getElementById("btn-search-go").addEventListener("click", () => {
    const q = input.value.trim();
    if (q) { switchView("view-reels"); loadLiveReels(q); }
  });
  input.addEventListener("keydown", e => {
    if (e.key === "Enter" && input.value.trim()) {
      switchView("view-reels");
      loadLiveReels(input.value.trim());
    }
  });
  document.querySelectorAll("#trending-chips .chip").forEach(chip => {
    chip.addEventListener("click", () => {
      document.querySelectorAll("#trending-chips .chip").forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
      input.value = chip.dataset.q;
      switchView("view-reels");
      loadLiveReels(chip.dataset.q);
    });
  });
}

function renderExploreGrid(reels) {
  const grid = document.getElementById("search-results-grid");
  grid.innerHTML = "";
  reels.forEach((reel, idx) => {
    const tile = document.createElement("div");
    tile.className = "grid-tile";
    tile.innerHTML = `<video src="${escapeHtml(reel.videoUrl)}" muted playsinline preload="metadata"></video><div class="grid-tile-overlay"><span>@${escapeHtml(reel.creator)}</span><span>&#9654;</span></div>`;
    tile.addEventListener("click", () => {
      switchView("view-reels");
      document.querySelector(`.reel-slide[data-index="${idx}"]`)?.scrollIntoView({ behavior: "instant" });
    });
    grid.appendChild(tile);
  });
}

function bindDownloads() {
  document.getElementById("btn-clear-downloads").addEventListener("click", () => {
    STATE.downloads = [];
    localStorage.setItem("sattureels_downloads", "[]");
    renderDownloads();
    showToast("Cleared");
  });
}

function renderDownloads() {
  const list = document.getElementById("downloads-list");
  if (!STATE.downloads.length) {
    list.innerHTML = `<div class="empty-state">No saved MP4 Reels yet.<br/>Tap the <strong>MP4</strong> button on any Reel to save it directly.</div>`;
    return;
  }
  list.innerHTML = "";
  STATE.downloads.forEach(item => {
    const row = document.createElement("div");
    row.className = "download-item";
    row.innerHTML = `<div class="download-thumb"><video src="${escapeHtml(item.videoUrl)}" muted playsinline preload="metadata"></video></div><div class="download-info"><h4>@${escapeHtml(item.creator)}</h4><p>${escapeHtml(item.caption)}</p><p>${escapeHtml(item.savedAt)}</p></div><button class="btn-outline-sm btn-redownload">Save MP4</button>`;
    row.querySelector(".btn-redownload").addEventListener("click", () => downloadReelMp4(item));
    list.appendChild(row);
  });
}

function hydrateSettingsForm() {
  document.getElementById("api-host").value = STATE.config.host || DEFAULT_CONFIG.host;
  document.getElementById("api-key").value = STATE.config.apiKey || DEFAULT_CONFIG.apiKey;
  document.getElementById("api-endpoint").value = STATE.config.endpoint || "";
}

function bindSettings() {
  document.getElementById("btn-set-dark").addEventListener("click", () => { STATE.config.mode = "dark"; localStorage.setItem("sattureels_config_v30", JSON.stringify(STATE.config)); applyMode("dark"); });
  document.getElementById("btn-set-light").addEventListener("click", () => { STATE.config.mode = "light"; localStorage.setItem("sattureels_config_v30", JSON.stringify(STATE.config)); applyMode("light"); });
  document.getElementById("btn-save-api").addEventListener("click", () => {
    STATE.config.host = document.getElementById("api-host").value.trim();
    STATE.config.apiKey = document.getElementById("api-key").value.trim();
    STATE.config.endpoint = document.getElementById("api-endpoint").value.trim();
    localStorage.setItem("sattureels_config_v30", JSON.stringify(STATE.config));
    showToast("Saved! Fetching live Reels...");
    switchView("view-reels");
    loadLiveReels(STATE.currentQuery);
  });
  document.getElementById("btn-test-api").addEventListener("click", () => {
    STATE.config.host = document.getElementById("api-host").value.trim();
    STATE.config.apiKey = document.getElementById("api-key").value.trim();
    STATE.config.endpoint = document.getElementById("api-endpoint").value.trim();
    localStorage.setItem("sattureels_config_v30", JSON.stringify(STATE.config));
    loadLiveReels(STATE.currentQuery, true);
  });
}

function bindModal() {
  document.getElementById("modal-close-btn").addEventListener("click", () => document.getElementById("guidance-modal").classList.add("hidden"));
  document.getElementById("modal-action-btn").addEventListener("click", () => {
    document.getElementById("guidance-modal").classList.add("hidden");
    switchView("view-settings");
  });
}

function showGuidanceModal(title, message, tip = "", showSettingsBtn = false) {
  document.getElementById("modal-title").textContent = title;
  document.getElementById("modal-message").textContent = message;
  const tipEl = document.getElementById("modal-tip");
  tipEl.textContent = tip;
  tipEl.classList.toggle("hidden", !tip);
  document.getElementById("modal-action-btn").classList.toggle("hidden", !showSettingsBtn);
  document.getElementById("guidance-modal").classList.remove("hidden");
}

let toastTimer;
function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add("hidden"), 2200);
}

function formatCount(n) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + "M";
  if (n >= 1000) return (n / 1000).toFixed(1) + "K";
  return String(n);
}

function escapeHtml(str) {
  return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
