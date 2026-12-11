(function () {
  "use strict";

  const PLAY_STORE_URL =
    "https://play.google.com/store/apps/details?id=com.zubairahmed.quranrecitation.korea";

  // Detect native Android WebView wrapper so app users don't see an install button
  const isAndroidWebView =
    typeof window.AndroidCast !== "undefined" ||
    /\bwv\b/.test(navigator.userAgent) ||
    new URLSearchParams(window.location.search).get("app") === "android";

  if (isAndroidWebView) {
    document.documentElement.classList.add("is-android-webview");
    return;
  }

  // Official Google Play SVG lockup (unchanged colors & 3.37:1 proportions)
  const BADGE_SVG = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 239 71" role="img" aria-label="Get it on Google Play">
      <rect width="239" height="71" rx="9" fill="#000000"/>
      <rect x="0.75" y="0.75" width="237.5" height="69.5" rx="8.25" fill="none" stroke="#A6A6A6" stroke-width="1.5"/>
      <g transform="translate(18, 15)">
        <path fill="#00D2FF" d="M1.2 1.1C0.8 1.5 0.6 2.2 0.6 3.1v34.8c0 0.9 0.2 1.6 0.6 2l0.1 0.1L20.8 20.5v-0.4L1.3 1L1.2 1.1z"/>
        <path fill="#00F076" d="M27.3 27l-6.5-6.5v-0.4l6.5-6.5 0.1 0.1 7.7 4.4c2.2 1.2 2.2 3.3 0 4.5l-7.7 4.4-0.1 0z"/>
        <path fill="#FF3A44" d="M27.4 26.9L20.8 20.3 1.2 39.9c0.7 0.8 1.9 0.9 3.3 0.1l22.9-13.1"/>
        <path fill="#FFD500" d="M27.4 13.7L4.5 0.6C3.1-0.2 1.9-0.1 1.2 0.7l19.6 19.6 6.6-6.6z"/>
      </g>
      <text x="68" y="25" fill="#FFFFFF" font-family="Roboto, Arial, sans-serif" font-size="11.5" font-weight="500" letter-spacing="0.6">GET IT ON</text>
      <text x="68" y="51" fill="#FFFFFF" font-family="Roboto, Arial, sans-serif" font-size="22.5" font-weight="600">Google Play</text>
    </svg>
  `;

  function createBadgeAnchor(extraClass) {
    const a = document.createElement("a");
    a.href = PLAY_STORE_URL;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.className = `gp-badge-slot ${extraClass || ""}`.trim();
    a.title = "Get Al-Quran Universal on Google Play";
    a.innerHTML = BADGE_SVG;
    return a;
  }

  function mountGooglePlayBadges() {
    // 1. Mount into any explicit placeholder <div id="google-play-header-badge"></div> or header
    const headerTarget =
      document.getElementById("google-play-header-badge") ||
      document.querySelector("header .header-actions, header nav, header");
    if (headerTarget && !headerTarget.querySelector(".gp-badge-slot")) {
      headerTarget.appendChild(createBadgeAnchor("gp-header-badge"));
    }

    // 2. Mount footer download banner at bottom of main content or footer
    const footerTarget =
      document.getElementById("google-play-footer-badge") ||
      document.querySelector("footer") ||
      document.body;

    if (footerTarget && !document.querySelector(".gp-footer-banner")) {
      const banner = document.createElement("div");
      banner.className = "gp-footer-banner";
      banner.innerHTML = `
        <p class="gp-footer-text">
          <strong>Al-Quran Universal for Android</strong><br>
          Offline Surahs, Hifz Loop, Car Mode &amp; TV Cast
        </p>
      `;
      banner.appendChild(createBadgeAnchor("gp-footer-badge"));
      footerTarget.appendChild(banner);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountGooglePlayBadges);
  } else {
    mountGooglePlayBadges();
  }
})();