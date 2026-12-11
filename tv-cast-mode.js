(function () {
  "use strict";

  let wakeLockSentinel = null;
  let idleTimer = null;
  let isTvActive = false;

  // Strip stray Unicode object replacement markers (\uFFFC / [OBJ])
  function sanitizeVerseText(text) {
    if (!text) return "";
    return String(text)
      .replace(/\uFFFC/g, "")
      .replace(/\[OBJ\]/gi, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  async function requestScreenWakeLock() {
    try {
      if ("wakeLock" in navigator && !wakeLockSentinel) {
        wakeLockSentinel = await navigator.wakeLock.request("screen");
        wakeLockSentinel.addEventListener("release", () => {
          wakeLockSentinel = null;
        });
      }
    } catch (_) {
      // Ignore if browser/WebView denies wakeLock
    }
  }

  async function releaseScreenWakeLock() {
    try {
      if (wakeLockSentinel) {
        await wakeLockSentinel.release();
        wakeLockSentinel = null;
      }
    } catch (_) {}
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && isTvActive) {
      requestScreenWakeLock();
    }
  });

  function ensureTvOverlay() {
    let overlay = document.getElementById("alquran-tv-overlay");
    if (overlay) return overlay;

    overlay = document.createElement("div");
    overlay.id = "alquran-tv-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-label", "TV Display Mode");
    overlay.innerHTML = `
      <div class="tv-header">
        <div class="tv-surah-badge" id="tv-surah-title">Al-Quran Universal</div>
        <div class="tv-status-pill" id="tv-ayah-badge">TV Display Mode</div>
      </div>
      <div class="tv-stage">
        <div class="tv-arabic-text" id="tv-arabic-display"></div>
        <div class="tv-translation-text" id="tv-translation-display"></div>
      </div>
      <div class="tv-controls">
        <button type="button" class="tv-btn" id="tv-prev-btn">◀ Prev</button>
        <button type="button" class="tv-btn tv-btn-primary" id="tv-play-pause-btn">⏯ Play / Pause</button>
        <button type="button" class="tv-btn" id="tv-next-btn">Next ▶</button>
        <button type="button" class="tv-btn" id="tv-exit-btn">✕ Exit TV Mode</button>
      </div>
    `;
    document.body.appendChild(overlay);

    const resetIdle = () => {
      overlay.classList.remove("is-idle");
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        if (isTvActive) overlay.classList.add("is-idle");
      }, 4000);
    };

    overlay.addEventListener("mousemove", resetIdle);
    overlay.addEventListener("touchstart", resetIdle, { passive: true });
    overlay.addEventListener("keydown", resetIdle);

    document.getElementById("tv-exit-btn").addEventListener("click", closeTvDisplayMode);
    document.getElementById("tv-play-pause-btn").addEventListener("click", () => {
      const audio = document.querySelector("audio");
      if (audio) {
        audio.paused ? audio.play() : audio.pause();
      } else if (typeof window.togglePlayPause === "function") {
        window.togglePlayPause();
      }
    });
    document.getElementById("tv-prev-btn").addEventListener("click", () => {
      if (typeof window.prevAyah === "function") window.prevAyah();
    });
    document.getElementById("tv-next-btn").addEventListener("click", () => {
      if (typeof window.nextAyah === "function") window.nextAyah();
    });

    document.addEventListener("keydown", (e) => {
      if (!isTvActive) return;
      if (e.key === "Escape") closeTvDisplayMode();
      if (e.key === "ArrowRight" && typeof window.nextAyah === "function") window.nextAyah();
      if (e.key === "ArrowLeft" && typeof window.prevAyah === "function") window.prevAyah();
      if (e.key === " " || e.key === "Enter") {
        if (document.activeElement && document.activeElement.tagName === "BUTTON") return;
        e.preventDefault();
        document.getElementById("tv-play-pause-btn").click();
      }
    });

    return overlay;
  }

  function updateTvDisplayContent(verse) {
    const overlay = ensureTvOverlay();
    const surahName = sanitizeVerseText(verse.surahName || "Al-Quran");
    const ayahNum = verse.ayahNumber || "";
    const arabic = sanitizeVerseText(verse.arabicText || "");
    const translation = sanitizeVerseText(verse.translationText || "");

    document.getElementById("tv-surah-title").textContent = surahName;
    document.getElementById("tv-ayah-badge").textContent = ayahNum ? `Ayah ${ayahNum}` : "TV Mode";
    document.getElementById("tv-arabic-display").innerHTML = ayahNum
      ? `${arabic} <span class="tv-ayah-end">﴿${ayahNum}﴾</span>`
      : arabic;
    document.getElementById("tv-translation-display").textContent = translation;
  }

  function openTvDisplayMode(verseData) {
    const overlay = ensureTvOverlay();
    isTvActive = true;
    overlay.classList.add("is-active");
    if (verseData) updateTvDisplayContent(verseData);
    requestScreenWakeLock();
    if (overlay.requestFullscreen && !document.fullscreenElement) {
      overlay.requestFullscreen().catch(() => {});
    }
  }

  function closeTvDisplayMode() {
    isTvActive = false;
    const overlay = document.getElementById("alquran-tv-overlay");
    if (overlay) overlay.classList.remove("is-active", "is-idle");
    releaseScreenWakeLock();
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }

  // Unified Cast + TV trigger called when user taps the TV / Cast button
  function startCastOrTvMode(verseData) {
    const data = verseData || window.currentVerseState || {};
    const audioUrl = data.audioUrl || (document.querySelector("audio") && document.querySelector("audio").src) || "";
    const surahName = sanitizeVerseText(data.surahName || "");
    const ayahNumber = Number(data.ayahNumber || 1);
    const arabicText = sanitizeVerseText(data.arabicText || "");
    const translationText = sanitizeVerseText(data.translationText || "");

    // 1. Native Android WebView @JavascriptInterface Bridge
    if (typeof window.AndroidCast !== "undefined" && typeof window.AndroidCast.openCastDialog === "function") {
      window.AndroidCast.openCastDialog(audioUrl, surahName, ayahNumber, arabicText, translationText);
      return;
    }

    // 2. Desktop Chrome / Presentation API fallback -> TV Display Mode
    if (navigator.presentation && navigator.presentation.defaultRequest) {
      navigator.presentation.defaultRequest.start().catch(() => {
        openTvDisplayMode({ surahName, ayahNumber, arabicText, translationText });
      });
      return;
    }

    // 3. Direct Full-Screen TV Display Mode (Smart View / HDMI / Desktop)
    openTvDisplayMode({ surahName, ayahNumber, arabicText, translationText });
  }

  // Call this whenever the active ayah changes during playback
  function syncActiveAyahToCastAndTv(verseData) {
    window.currentVerseState = verseData;
    const audioUrl = verseData.audioUrl || (document.querySelector("audio") && document.querySelector("audio").src) || "";
    const surahName = sanitizeVerseText(verseData.surahName || "");
    const ayahNumber = Number(verseData.ayahNumber || 1);
    const arabicText = sanitizeVerseText(verseData.arabicText || "");
    const translationText = sanitizeVerseText(verseData.translationText || "");

    if (typeof window.AndroidCast !== "undefined") {
      if (typeof window.AndroidCast.updateAyah === "function") {
        window.AndroidCast.updateAyah(audioUrl, surahName, ayahNumber, arabicText, translationText);
      } else if (typeof window.AndroidCast.openCastDialog === "function") {
        window.AndroidCast.openCastDialog(audioUrl, surahName, ayahNumber, arabicText, translationText);
      }
    }

    if (isTvActive) {
      updateTvDisplayContent({ surahName, ayahNumber, arabicText, translationText });
    }
  }

  // Keep screen awake whenever standard audio plays
  document.addEventListener(
    "play",
    (e) => {
      if (e.target && e.target.tagName === "AUDIO") requestScreenWakeLock();
    },
    true
  );

  window.AlQuranCast = {
    startCastOrTvMode,
    syncActiveAyahToCastAndTv,
    openTvDisplayMode,
    closeTvDisplayMode,
    sanitizeVerseText
  };
})();