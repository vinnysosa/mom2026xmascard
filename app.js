(function () {
  const SWIPE_THRESHOLD = 46;
  const REQUEST_MS = 10000;
  const PASSCODE_STORAGE_KEY = "cardPasscode";

  const gate = document.getElementById("gate");
  const gateForm = document.getElementById("gate-form");
  const gateInput = document.getElementById("gate-input");
  const gateError = document.getElementById("gate-error");
  const gateSubmit = document.getElementById("gate-submit");
  const viewer = document.getElementById("viewer");
  const progressBar = document.getElementById("progress-bar");
  const slidesTrack = document.getElementById("slides-track");
  const btnBack = document.getElementById("btn-back");
  const btnNext = document.getElementById("btn-next");
  const pageHint = document.getElementById("page-hint");
  const slidesViewport = document.getElementById("slides-viewport");
  const snowCanvas = document.getElementById("snow-canvas");

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TRANSITION_MS = reduceMotion ? 20 : 920;

  let expandedSlides = [];
  let slideElements = [];
  let currentIndex = 0;
  let isTransitioning = false;
  let transitionTimer = 0;
  let pendingIndex = 0;
  let finishCurrent = null;
  let coverOpened = false;
  let giftConfettiFired = false;
  let giftRevealInFlight = false;

  function giftRevealConfig() {
    const gr = CARD_CONFIG.giftReveal;
    if (!gr || !gr.url || gr.url.includes("PASTE_APPS_SCRIPT")) return null;
    return gr;
  }

  function buildRevealQuery(extra) {
    const gr = giftRevealConfig();
    const params = new URLSearchParams(extra || {});
    if (!gr) return params;
    if (gr.secret) params.set("secret", gr.secret);
    if (gr.usePasscode) {
      const pc = sessionStorage.getItem(PASSCODE_STORAGE_KEY);
      if (pc) params.set("passcode", pc);
    }
    return params;
  }

  function withTimeout(promise, ms) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("timeout")), ms);
      promise.then(
        (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        (err) => {
          clearTimeout(timer);
          reject(err);
        }
      );
    });
  }

  function fetchRevealJson(params) {
    const gr = giftRevealConfig();
    if (!gr) return Promise.reject(new Error("no gift reveal url"));
    const url = `${gr.url}?${params.toString()}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_MS);
    return fetch(url, { signal: controller.signal, redirect: "follow" })
      .then(async (res) => {
        const text = await res.text();
        if (text.trim().startsWith("<")) {
          throw new Error("html response");
        }
        const data = JSON.parse(text);
        if (!res.ok && !data.error) throw new Error("request failed");
        return data;
      })
      .finally(() => clearTimeout(timer));
  }

  function fetchRevealJsonp(params) {
    const gr = giftRevealConfig();
    if (!gr) return Promise.reject(new Error("no gift reveal url"));
    const callbackName = `giftReveal_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    params.set("callback", callbackName);
    const url = `${gr.url}?${params.toString()}`;
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      let settled = false;
      const timer = setTimeout(() => fail(new Error("jsonp timeout")), REQUEST_MS);

      function cleanup() {
        clearTimeout(timer);
        delete window[callbackName];
        script.remove();
      }

      function fail(err) {
        if (settled) return;
        settled = true;
        cleanup();
        reject(err);
      }

      window[callbackName] = (data) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(data);
      };
      script.onerror = () => fail(new Error("jsonp failed"));
      script.onload = () => {
        setTimeout(() => {
          if (!settled) fail(new Error("jsonp empty"));
        }, 350);
      };
      script.src = url;
      document.head.appendChild(script);
    });
  }

  function requestReveal(params) {
    const jsonpParams = new URLSearchParams(params);
    return fetchRevealJsonp(jsonpParams).catch(() =>
      fetchRevealJson(new URLSearchParams(params))
    );
  }

  function validatePasscodeWithServer(passcode) {
    const params = new URLSearchParams({ validate: "1", passcode: String(passcode) });
    const gr = giftRevealConfig();
    if (gr?.secret) params.set("secret", gr.secret);
    return withTimeout(requestReveal(params), REQUEST_MS + 500);
  }

  function expandSlides(slides) {
    const out = [];
    for (const slide of slides || []) {
      if (!slide) continue;
      if (slide.type === "photo" && slide.captionMode === "separate") {
        out.push({
          type: "typography",
          transition: slide.transition,
          stat: slide.stat,
          headline: slide.headline,
          caption: slide.caption,
          _sourceFile: slide.file,
        });
        out.push({
          type: "photo-full",
          transition: slide.transition,
          file: slide.file,
          headline: slide.headline,
          objectPosition: slide.objectPosition,
          objectFit: slide.objectFit,
          _photoOnly: true,
        });
      } else {
        out.push({ ...slide });
      }
    }
    return out;
  }

  function imagePath(file) {
    return `images/${file}`;
  }

  function slideImage(el) {
    return el && el.querySelector(".photo-frame img");
  }

  function hydrateSlideImage(index, eager) {
    const slide = expandedSlides[index];
    const img = slideImage(slideElements[index]);
    if (!img || !slide?.file) return;
    const src = imagePath(slide.file);
    img.decoding = "async";
    img.loading = eager ? "eager" : "lazy";
    if (img.getAttribute("src") !== src) img.src = src;
  }

  function dehydrateSlideImage(index) {
    const el = slideElements[index];
    const img = slideImage(el);
    if (!img || !img.getAttribute("src")) return;
    img.removeAttribute("src");
    img.loading = "lazy";
    el.querySelector(".photo-frame")?.classList.remove("is-ken-burns");
  }

  function syncVisibleImages(index) {
    for (let i = 0; i < slideElements.length; i++) {
      const dist = Math.abs(i - index);
      if (dist <= 2) hydrateSlideImage(i, dist <= 1);
      else dehydrateSlideImage(i);
    }
  }

  function liveIndex() {
    return isTransitioning ? pendingIndex : currentIndex;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function glueCopy(str) {
    let s = String(str || "");
    if (!s) return s;
    const phrases = [
      "5 months of Gemini",
      "5 Months of Gemini",
      "gift link",
      "Open my gift",
      "Open the card",
      "Open Card",
      "For Mom",
      "For you, Mom",
      "family number",
      "Merry Christmas, Mom",
    ];
    for (const phrase of phrases) {
      const glued = phrase.replace(/ /g, "\u00A0");
      s = s.split(phrase).join(glued);
    }
    s = s.replace(/ ([^\s]+(?:\u00A0[^\s]+)*)$/u, "\u00A0$1");
    return s;
  }

  function formatCopy(str) {
    return escapeHtml(glueCopy(str)).replace(/\u00A0/g, "&nbsp;");
  }

  function letterSheet(slide) {
    let html = '<div class="letter-sheet">';
    if (slide.stat) html += `<p class="slide-stat">${formatCopy(slide.stat)}</p>`;
    html += `<h2 class="slide-headline">${formatCopy(slide.headline || "")}</h2>`;
    if (slide.caption) html += `<p class="slide-caption">${formatCopy(slide.caption)}</p>`;
    html += "</div>";
    return html;
  }

  function createPhotoFrame(slide, opts = {}) {
    const { overlay = false } = opts;
    const frame = document.createElement("div");
    frame.className = "photo-frame";
    if (slide.objectPosition) {
      frame.style.setProperty("--photo-position", String(slide.objectPosition));
    }
    if (slide.objectFit === "cover" || slide.objectFit === "contain") {
      frame.style.setProperty("--photo-fit", slide.objectFit);
    }
    if (slide.file) {
      const img = document.createElement("img");
      img.alt = slide.headline || "A family photograph";
      img.decoding = "async";
      img.loading = "lazy";
      img.dataset.src = imagePath(slide.file);
      const showPlaceholder = () => {
        try {
          img.remove();
          if (!frame.querySelector(".photo-placeholder")) {
            frame.appendChild(createPlaceholder(slide, overlay));
          }
        } catch (_) {
          /* keep the frame empty rather than throwing mid-nav */
        }
      };
      img.addEventListener("load", () => {
        const host = frame.closest(".slide");
        if (host && host.classList.contains("is-active")) {
          frame.classList.add("is-ken-burns");
        }
      });
      img.addEventListener("error", showPlaceholder, { once: true });
      frame.appendChild(img);
    } else {
      frame.appendChild(createPlaceholder(slide, overlay));
    }

    return frame;
  }

  function createPhotoOverlay(slide) {
    const overlayEl = document.createElement("div");
    overlayEl.className = "photo-overlay";
    if (slide.stat) {
      overlayEl.innerHTML += `<p class="slide-stat">${formatCopy(slide.stat)}</p>`;
    }
    overlayEl.innerHTML += `<h2 class="slide-headline">${formatCopy(slide.headline || "")}</h2>`;
    if (slide.caption) {
      overlayEl.innerHTML += `<p class="slide-caption">${formatCopy(slide.caption)}</p>`;
    }
    return overlayEl;
  }

  function createPlaceholder(slide, quiet) {
    const el = document.createElement("div");
    el.className = "photo-placeholder";
    const title = quiet ? "" : slide.headline || "A photograph from this year";
    el.innerHTML = `
      <div class="photo-placeholder-ornament" aria-hidden="true">❄</div>
      ${title ? `<p class="photo-placeholder-title">${formatCopy(title)}</p>` : ""}
      <p class="photo-placeholder-hint">${formatCopy("This frame is waiting for the picture.")}</p>
    `;
    return el;
  }

  function presentMarkup() {
    return `
      <div class="present" aria-hidden="true">
        <div class="present-bow"></div>
        <div class="present-lid"></div>
        <div class="present-box"></div>
        <div class="present-ribbon-v"></div>
        <div class="present-ribbon-h"></div>
      </div>
    `;
  }

  function buildSlideElement(slide, index) {
    const el = document.createElement("article");
    el.className = "slide";
    el.dataset.index = String(index);
    el.setAttribute("aria-hidden", "true");

    if (slide.type === "cover") {
      el.classList.add("slide--cover");
      el.innerHTML = `<p class="cover-kicker">${formatCopy(CARD_CONFIG.dedication || "For Mom")}</p>`;
      const env = document.createElement("div");
      env.className = "envelope";
      env.setAttribute("role", "button");
      env.setAttribute("tabindex", "0");
      env.setAttribute("aria-label", "Open the envelope");
      env.innerHTML = `
        <div class="envelope-back"></div>
        <div class="envelope-letter">
          <span class="envelope-letter-text">${formatCopy(slide.headline)}</span>
        </div>
        <div class="envelope-body"></div>
        <div class="envelope-flap"></div>
        <div class="envelope-ribbon"></div>
        <div class="envelope-seal"></div>
      `;
      const copy = document.createElement("div");
      copy.className = "cover-copy";
      copy.innerHTML = `
        <h2 class="slide-headline">${formatCopy(slide.headline)}</h2>
        <p class="slide-caption">${formatCopy(slide.caption)}</p>
        <p class="cover-from">${formatCopy(CARD_CONFIG.fromLine || "From Vinny and the family")}</p>
        <button type="button" class="btn-open-card">${formatCopy("Open Card")}</button>
      `;
      el.appendChild(env);
      el.appendChild(copy);

      const openCard = () => openEnvelope(el, env);
      copy.querySelector(".btn-open-card").addEventListener("click", (e) => {
        e.stopPropagation();
        openCard();
      });
      env.addEventListener("click", openCard);
      env.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openCard();
        }
      });
    } else if (slide.type === "typography" || slide.type === "text") {
      el.classList.add(slide.type === "text" ? "slide--text" : "slide--typography");
      el.innerHTML = letterSheet(slide);
    } else if (slide.type === "photo" || slide.type === "photo-full") {
      el.classList.add("slide--photo");
      if (slide.type === "photo-full") el.classList.add("slide--photo-full");
      const overlay = slide.type === "photo" && slide.captionMode === "overlay";
      if (overlay) el.classList.add("slide--photo-overlay");
      el.appendChild(createPhotoFrame(slide, { overlay }));
      if (overlay) el.appendChild(createPhotoOverlay(slide));
    } else if (slide.type === "gift") {
      el.classList.add("slide--gift");
      const gift = CARD_CONFIG.gift;
      el.innerHTML = `
        <div class="gift-stage" data-gift-stage>
          <div class="gift-panel gift-panel--ready" data-gift-panel="ready">
            ${presentMarkup()}
            <h2 class="slide-headline">${formatCopy(slide.headline)}</h2>
            <p class="slide-caption">${formatCopy(slide.caption)}</p>
            <div class="gift-open-wrap">
              <button type="button" class="btn-gift-open" data-gift-open>${formatCopy("Open my gift")}</button>
            </div>
            <p class="gift-error hidden" data-gift-error role="alert"></p>
          </div>
          <div class="gift-panel gift-panel--success hidden" data-gift-panel="success" aria-hidden="true">
            <p class="gift-success-kicker">${formatCopy("For you, Mom")}</p>
            ${presentMarkup()}
            <h2 class="gift-success-title">${formatCopy(gift.successTitle)}</h2>
            <p class="gift-success-message">${formatCopy(gift.successMessage)}</p>
            ${
              gift.helperNote
                ? `<p class="gift-helper">${formatCopy(gift.helperNote)}</p>`
                : ""
            }
          </div>
        </div>
      `;
      el.querySelector("[data-gift-open]")?.addEventListener("click", () => handleOpenGift(el));
      el.dataset.giftState = "ready";
    }

    return el;
  }

  function openEnvelope(slideEl, envelopeEl) {
    if (coverOpened || isTransitioning) return;
    envelopeEl.classList.add("is-opening");
    const flapWait = reduceMotion ? 20 : 700;
    const turnWait = reduceMotion ? 40 : 1450;
    setTimeout(() => envelopeEl.classList.add("is-open"), flapWait);
    coverOpened = true;
    updateChrome();
    setTimeout(() => {
      if (currentIndex === 0) goTo(1);
    }, turnWait);
  }

  function giftErrorMessage(payload) {
    const err = payload?.error;
    if (err === "unauthorized") {
      return "We couldn’t confirm this card. Go back and enter the family number again.";
    }
    if (err === "rate_limited") {
      return payload.message || "The gift is already on its way. Check your email in a moment.";
    }
    if (err === "send_failed" || err === "misconfigured" || err === "empty") {
      return "We couldn’t send the gift just now. Try once more in a little while.";
    }
    return "We couldn’t send the gift just now. Try once more?";
  }

  function showGiftReadyState(slideEl) {
    slideEl.dataset.giftState = "ready";
    slideEl.querySelector("[data-gift-stage]")?.classList.remove("is-unwrapping", "is-open");
    slideEl.querySelector("[data-gift-panel=ready]")?.classList.remove("hidden");
    const successPanel = slideEl.querySelector("[data-gift-panel=success]");
    if (successPanel) {
      successPanel.classList.add("hidden");
      successPanel.setAttribute("aria-hidden", "true");
    }
    const errEl = slideEl.querySelector("[data-gift-error]");
    if (errEl) errEl.classList.add("hidden");
    const btn = slideEl.querySelector("[data-gift-open]");
    if (btn) {
      btn.disabled = false;
      btn.classList.remove("is-loading");
      btn.textContent = glueCopy("Open my gift");
    }
  }

  function showGiftSuccessState(slideEl, opts = {}) {
    slideEl.dataset.giftState = "sent";
    const stage = slideEl.querySelector("[data-gift-stage]");
    stage?.classList.add("is-unwrapping", "is-open");
    slideEl.querySelector("[data-gift-panel='ready']")?.classList.add("hidden");
    const successPanel = slideEl.querySelector("[data-gift-panel='success']");
    if (successPanel) {
      successPanel.classList.remove("hidden");
      successPanel.setAttribute("aria-hidden", "false");
      const msgEl = successPanel.querySelector(".gift-success-message");
      const gift = CARD_CONFIG.gift || {};
      if (msgEl) {
        msgEl.textContent = glueCopy(
          opts.fallback
            ? gift.fallbackSuccessMessage || gift.successMessage
            : gift.successMessage
        );
      }
    }
    fireGiftConfetti();
  }

  function showGiftError(slideEl, message) {
    slideEl.querySelector("[data-gift-stage]")?.classList.remove("is-unwrapping", "is-open");
    const errEl = slideEl.querySelector("[data-gift-error]");
    if (errEl) {
      errEl.textContent = glueCopy(message);
      errEl.classList.remove("hidden");
    }
    const btn = slideEl.querySelector("[data-gift-open]");
    if (btn) {
      btn.disabled = false;
      btn.classList.remove("is-loading");
      btn.textContent = glueCopy("Try again");
    }
  }

  function sendGiftEmail() {
    const params = buildRevealQuery({ send: "1" });
    return withTimeout(requestReveal(params), REQUEST_MS + 500);
  }

  function handleOpenGift(slideEl) {
    if (slideEl.dataset.giftState === "sent") return;
    if (giftRevealInFlight) return;

    const btn = slideEl.querySelector("[data-gift-open]");
    const errEl = slideEl.querySelector("[data-gift-error]");
    const stage = slideEl.querySelector("[data-gift-stage]");
    if (errEl) errEl.classList.add("hidden");
    stage?.classList.add("is-unwrapping");

    if (!giftRevealConfig()) {
      showGiftSuccessState(slideEl);
      return;
    }

    giftRevealInFlight = true;
    if (btn) {
      btn.disabled = true;
      btn.classList.add("is-loading");
      btn.textContent = glueCopy("Unwrapping…");
    }

    sendGiftEmail()
      .then((data) => {
        if (data && data.ok && data.sent) {
          showGiftSuccessState(slideEl);
        } else if (data && data.error === "rate_limited") {
          showGiftSuccessState(slideEl);
        } else if (data && data.error) {
          showGiftError(slideEl, giftErrorMessage(data));
        } else {
          // Apps Script /exec can 302 to Google sign-in; keep the gift slide usable.
          showGiftSuccessState(slideEl, { fallback: true });
        }
      })
      .catch(() => {
        showGiftSuccessState(slideEl, { fallback: true });
      })
      .finally(() => {
        giftRevealInFlight = false;
      });
  }

  function fireGiftConfetti() {
    if (giftConfettiFired || reduceMotion || typeof confetti !== "function") return;
    giftConfettiFired = true;
    const colors = ["#c41e3a", "#1f6b45", "#c6a15b", "#ffffff"];
    confetti({
      particleCount: 70,
      spread: 62,
      startVelocity: 28,
      gravity: 0.7,
      ticks: 220,
      origin: { y: 0.58 },
      colors,
    });
  }

  function buildProgressBar(count) {
    progressBar.innerHTML = "";
    for (let i = 0; i < count; i++) {
      const seg = document.createElement("div");
      seg.className = "progress-segment";
      progressBar.appendChild(seg);
    }
  }

  function updateProgressBar(index) {
    const segments = progressBar.querySelectorAll(".progress-segment");
    segments.forEach((seg, i) => {
      seg.classList.toggle("is-complete", i < index);
      seg.classList.toggle("is-active", i === index);
    });
  }

  function transitionName(slide, direction) {
    const t = slide?.transition || "fade";
    const valid = ["fade", "slide-down", "slide-up", "slide-left", "slide-right", "flip-away"];
    const name = valid.includes(t) ? t : "fade";
    return direction === "enter" ? `enter-${name}` : `exit-${name}`;
  }

  const TRANSITION_CLASSES = [
    "exit-fade",
    "exit-slide-down",
    "exit-slide-up",
    "exit-slide-left",
    "exit-slide-right",
    "exit-flip-away",
    "enter-fade",
    "enter-slide-down",
    "enter-slide-up",
    "enter-slide-left",
    "enter-slide-right",
    "enter-flip-away",
  ];

  function unlockTransition() {
    isTransitioning = false;
    finishCurrent = null;
    if (transitionTimer) {
      clearTimeout(transitionTimer);
      transitionTimer = 0;
    }
    updateChrome();
  }

  function goTo(targetIndex) {
    if (targetIndex < 0 || targetIndex >= slideElements.length) return;
    if (currentIndex === 0 && !coverOpened && targetIndex > 0) return;
    if (targetIndex === currentIndex && !isTransitioning) return;
    if (isTransitioning && targetIndex === pendingIndex) return;

    if (isTransitioning && typeof finishCurrent === "function") {
      finishCurrent();
    }
    if (targetIndex === currentIndex) return;

    const outgoing = slideElements[currentIndex];
    const incoming = slideElements[targetIndex];
    const outSlide = expandedSlides[currentIndex];
    const inSlide = expandedSlides[targetIndex];
    if (!outgoing || !incoming) return;

    pendingIndex = targetIndex;
    isTransitioning = true;
    updateChrome();
    syncVisibleImages(targetIndex);

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      if (transitionTimer) {
        clearTimeout(transitionTimer);
        transitionTimer = 0;
      }
      try {
        outgoing.classList.remove("is-exiting");
        TRANSITION_CLASSES.forEach((c) => {
          outgoing.classList.remove(c);
          incoming.classList.remove(c);
        });
        incoming.classList.add("is-active");
        incoming.setAttribute("aria-hidden", "false");
        outgoing.classList.remove("is-active");
        outgoing.setAttribute("aria-hidden", "true");
        currentIndex = targetIndex;
        pendingIndex = targetIndex;
        updateProgressBar(currentIndex);
        syncVisibleImages(currentIndex);
      } catch (_) {
        currentIndex = targetIndex;
        pendingIndex = targetIndex;
      } finally {
        unlockTransition();
      }
    };
    finishCurrent = finish;

    try {
      outgoing.classList.add("is-exiting");
      outgoing.classList.remove("is-active");
      outgoing.classList.add(transitionName(outSlide, "exit"));
      outgoing.setAttribute("aria-hidden", "true");

      incoming.classList.add("is-active");
      incoming.classList.add(transitionName(inSlide, "enter"));
      incoming.setAttribute("aria-hidden", "false");

      if (reduceMotion) {
        finish();
        return;
      }
      transitionTimer = setTimeout(finish, TRANSITION_MS);
    } catch (_) {
      try {
        incoming.classList.add("is-active");
        incoming.setAttribute("aria-hidden", "false");
        outgoing.classList.remove("is-active", "is-exiting");
        outgoing.setAttribute("aria-hidden", "true");
        TRANSITION_CLASSES.forEach((c) => {
          outgoing.classList.remove(c);
          incoming.classList.remove(c);
        });
      } catch (__) {
        /* snap even if classList fails */
      }
      finish();
    }
  }

  function updateNavButtons() {
    const idx = liveIndex();
    const onCover = idx === 0 && !coverOpened;
    const onLast = idx >= slideElements.length - 1;
    btnBack.disabled = idx <= 0 || onCover;
    btnNext.disabled = onCover || onLast;
    btnNext.textContent = glueCopy("Continue");
    if (pageHint) {
      pageHint.textContent = glueCopy(onLast ? "Merry Christmas, Mom" : "Swipe, or continue");
    }
  }

  function updateChrome() {
    const idx = liveIndex();
    const onCover = idx === 0 && !coverOpened;
    viewer.classList.toggle("is-cover", onCover);
    updateNavButtons();
  }

  function canTurnPages() {
    if (viewer.classList.contains("hidden")) return false;
    if (liveIndex() === 0 && !coverOpened) return false;
    return true;
  }

  function goForward() {
    if (!canTurnPages()) return;
    const from = liveIndex();
    if (from < slideElements.length - 1) goTo(from + 1);
  }

  function goBack() {
    if (!canTurnPages()) return;
    const from = liveIndex();
    if (from > 0) goTo(from - 1);
  }

  function initSlides() {
    expandedSlides = expandSlides(CARD_CONFIG.slides);
    buildProgressBar(expandedSlides.length);
    slidesTrack.innerHTML = "";
    slideElements = expandedSlides.map((slide, i) => {
      let el;
      try {
        el = buildSlideElement(slide, i);
      } catch (_) {
        el = document.createElement("article");
        el.className = "slide";
        el.dataset.index = String(i);
      }
      if (i === 0) {
        el.classList.add("is-active");
        el.setAttribute("aria-hidden", "false");
      }
      slidesTrack.appendChild(el);
      return el;
    });
    currentIndex = 0;
    pendingIndex = 0;
    coverOpened = false;
    updateProgressBar(0);
    updateChrome();
    syncVisibleImages(0);
  }

  function showViewer() {
    gate.classList.add("hidden");
    gate.setAttribute("aria-hidden", "true");
    viewer.classList.remove("hidden");
    viewer.setAttribute("aria-hidden", "false");
    initSlides();
  }

  function storePasscodeAndEnter(val) {
    sessionStorage.setItem(PASSCODE_STORAGE_KEY, val);
    gateError.classList.add("hidden");
    showViewer();
  }

  function setGateBusy(busy) {
    gateSubmit.disabled = busy;
    gateSubmit.textContent = glueCopy(busy ? "Opening…" : "Open the card");
  }

  function initGate() {
    const gr = giftRevealConfig();
    const needsGate = Boolean(CARD_CONFIG.passcode) || (gr && gr.usePasscode);

    if (!needsGate) {
      showViewer();
      return;
    }

    gate.classList.remove("hidden");
    gate.setAttribute("aria-hidden", "false");
    viewer.classList.add("hidden");

    gateForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = gateInput.value.trim();
      if (!val) {
        gateError.classList.remove("hidden");
        return;
      }

      if (CARD_CONFIG.passcode && val === String(CARD_CONFIG.passcode)) {
        storePasscodeAndEnter(val);
        return;
      }

      if (gr && gr.usePasscode && !CARD_CONFIG.passcode) {
        setGateBusy(true);
        gateError.classList.add("hidden");
        validatePasscodeWithServer(val)
          .then((data) => {
            if (data && data.ok && !data.error) {
              storePasscodeAndEnter(val);
            } else {
              gateError.classList.remove("hidden");
              gateInput.select();
            }
          })
          .catch(() => {
            gateError.textContent = glueCopy(
              "The card couldn’t be opened just now. Try that number once more?"
            );
            gateError.classList.remove("hidden");
            gateInput.select();
          })
          .finally(() => setGateBusy(false));
        return;
      }

      gateError.classList.remove("hidden");
      gateInput.select();
    });
  }

  function startSnow() {
    if (!snowCanvas || reduceMotion) return;
    const ctx = snowCanvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let flakes = [];
    let raf = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      snowCanvas.width = Math.floor(width * dpr);
      snowCanvas.height = Math.floor(height * dpr);
      snowCanvas.style.width = width + "px";
      snowCanvas.style.height = height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function makeFlakes() {
      const count = width < 720 ? 36 : 72;
      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 1.1 + Math.random() * 3.4,
        speed: 0.45 + Math.random() * 1.35,
        drift: Math.random() * Math.PI * 2,
        sway: 0.25 + Math.random() * 0.55,
        opacity: 0.45 + Math.random() * 0.5,
      }));
    }

    function tick() {
      ctx.clearRect(0, 0, width, height);
      for (const flake of flakes) {
        flake.y += flake.speed;
        flake.drift += 0.012;
        flake.x += Math.sin(flake.drift) * flake.sway;
        if (flake.y > height + 8) {
          flake.y = -8;
          flake.x = Math.random() * width;
        }
        if (flake.x > width + 8) flake.x = -8;
        if (flake.x < -8) flake.x = width + 8;
        ctx.beginPath();
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.95, flake.opacity + 0.15)})`;
        if (width >= 720) {
          ctx.shadowColor = "rgba(90, 130, 115, 0.45)";
          ctx.shadowBlur = 5;
        } else {
          ctx.shadowBlur = 0;
        }
        ctx.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    }

    resize();
    makeFlakes();
    tick();
    window.addEventListener("resize", () => {
      resize();
      makeFlakes();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
      } else {
        tick();
      }
    });
  }

  btnNext.addEventListener("click", goForward);
  btnBack.addEventListener("click", goBack);

  document.addEventListener("keydown", (e) => {
    if (viewer.classList.contains("hidden")) return;
    const tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      goForward();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      goBack();
    }
  });

  slidesViewport.addEventListener("click", (e) => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    if (!canTurnPages()) return;
    if (e.target.closest("button, a, input")) return;
    const rect = slidesViewport.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (x > rect.width * 0.62) goForward();
    else if (x < rect.width * 0.28) goBack();
  });

  let touchStartX = 0;
  let touchStartY = 0;
  let suppressClick = false;

  slidesViewport.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    },
    { passive: true }
  );

  slidesViewport.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - touchStartX;
      const dy = e.touches[0].clientY - touchStartY;
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 8) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  slidesViewport.addEventListener(
    "touchend",
    (e) => {
      if (e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) < Math.abs(dy)) return;
      suppressClick = true;
      setTimeout(() => {
        suppressClick = false;
      }, 400);
      if (dx < 0) goForward();
      else goBack();
    },
    { passive: true }
  );

  startSnow();
  initGate();
})();
