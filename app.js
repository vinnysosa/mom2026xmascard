(function () {
  const TRANSITION_MS = 520;
  const SWIPE_THRESHOLD = 50;

  const gate = document.getElementById("gate");
  const gateForm = document.getElementById("gate-form");
  const gateInput = document.getElementById("gate-input");
  const gateError = document.getElementById("gate-error");
  const viewer = document.getElementById("viewer");
  const progressBar = document.getElementById("progress-bar");
  const slidesTrack = document.getElementById("slides-track");
  const btnBack = document.getElementById("btn-back");
  const btnNext = document.getElementById("btn-next");
  const slidesViewport = document.getElementById("slides-viewport");

  let expandedSlides = [];
  let slideElements = [];
  let currentIndex = 0;
  let isTransitioning = false;
  let coverOpened = false;
  let giftConfettiFired = false;
  let giftRevealInFlight = false;
  const imageCache = new Map();
  const PASSCODE_STORAGE_KEY = "cardPasscode";

  function giftRevealConfig() {
    const gr = CARD_CONFIG.giftReveal;
    if (!gr || !gr.url || gr.url.includes("PASTE_APPS_SCRIPT")) return null;
    return gr;
  }

  function buildRevealQuery(extra) {
    const gr = giftRevealConfig();
    const params = new URLSearchParams(extra || {});
    if (!gr) return params;
    if (gr.secret) {
      params.set("secret", gr.secret);
    }
    if (gr.usePasscode) {
      const pc = sessionStorage.getItem(PASSCODE_STORAGE_KEY);
      if (pc) params.set("passcode", pc);
    }
    return params;
  }

  function fetchRevealJson(params) {
    const gr = giftRevealConfig();
    if (!gr) return Promise.reject(new Error("no gift reveal url"));
    const url = `${gr.url}?${params.toString()}`;
    return fetch(url).then(async (res) => {
      const data = await res.json().catch(() => ({}));
      if (!res.ok && !data.error) {
        throw new Error("request failed");
      }
      return data;
    });
  }

  function fetchRevealJsonp(params) {
    const gr = giftRevealConfig();
    if (!gr) return Promise.reject(new Error("no gift reveal url"));
    const callbackName = `giftReveal_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    params.set("callback", callbackName);
    const url = `${gr.url}?${params.toString()}`;
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error("jsonp timeout"));
      }, 15000);
      function cleanup() {
        clearTimeout(timer);
        delete window[callbackName];
        script.remove();
      }
      window[callbackName] = (data) => {
        cleanup();
        resolve(data);
      };
      script.onerror = () => {
        cleanup();
        reject(new Error("jsonp failed"));
      };
      script.src = url;
      document.head.appendChild(script);
    });
  }

  function fetchGiftReveal(extraParams) {
    const params = buildRevealQuery(extraParams);
    return fetchRevealJson(params).catch(() => fetchRevealJsonp(new URLSearchParams(params)));
  }

  function validatePasscodeWithServer(passcode) {
    const params = new URLSearchParams({ validate: "1", passcode: String(passcode) });
    const gr = giftRevealConfig();
    if (gr?.secret) params.set("secret", gr.secret);
    return fetchRevealJson(params).catch(() => fetchRevealJsonp(params));
  }

  function expandSlides(slides) {
    const out = [];
    for (const slide of slides) {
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

  function preloadImage(file) {
    if (!file || imageCache.has(file)) return;
    const img = new Image();
    img.src = imagePath(file);
    imageCache.set(file, img);
  }

  function preloadAdjacent(index) {
    const next = expandedSlides[index + 1];
    if (next?.file) preloadImage(next.file);
    const prev = expandedSlides[index - 1];
    if (prev?.file) preloadImage(prev.file);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function createPhotoFrame(slide, opts = {}) {
    const { overlay = false, fullBleed = false } = opts;
    const frame = document.createElement("div");
    frame.className = "photo-frame" + (fullBleed ? "" : "");
    if (slide.file) {
      const img = document.createElement("img");
      img.alt = slide.headline || slide.file;
      img.decoding = "async";
      img.loading = "eager";
      img.src = imagePath(slide.file);
      img.addEventListener(
        "load",
        () => {
          frame.classList.add("is-ken-burns");
        },
        { once: true }
      );
      img.addEventListener(
        "error",
        () => {
          img.remove();
          frame.appendChild(createPlaceholder(slide.file));
        },
        { once: true }
      );
      frame.appendChild(img);
    }

    if (overlay && !slide._photoOnly) {
      const overlayEl = document.createElement("div");
      overlayEl.className = "photo-overlay";
      if (slide.stat) {
        overlayEl.innerHTML += `<p class="slide-stat">${escapeHtml(slide.stat)}</p>`;
      }
      overlayEl.innerHTML += `<h2 class="slide-headline">${escapeHtml(slide.headline || "")}</h2>`;
      if (slide.caption) {
        overlayEl.innerHTML += `<p class="slide-caption">${escapeHtml(slide.caption)}</p>`;
      }
      frame.appendChild(overlayEl);
    }
    return frame;
  }

  function createPlaceholder(filename) {
    const el = document.createElement("div");
    el.className = "photo-placeholder";
    el.innerHTML = `
      <span class="photo-placeholder-icon" aria-hidden="true">📷</span>
      <span class="photo-placeholder-name">${escapeHtml(filename)}</span>
      <p class="photo-placeholder-hint">Add this image to <code>images/</code></p>
    `;
    return el;
  }

  function buildSlideElement(slide, index) {
    const el = document.createElement("article");
    el.className = "slide";
    el.dataset.index = String(index);
    el.setAttribute("aria-hidden", "true");

    if (slide.type === "cover") {
      el.classList.add("slide--cover");
      el.innerHTML = `<p class="cover-brand">2026 With the Sosas</p>`;
      const env = document.createElement("div");
      env.className = "envelope";
      env.setAttribute("role", "button");
      env.setAttribute("tabindex", "0");
      env.setAttribute("aria-label", "Open envelope");
      env.innerHTML = `
        <div class="envelope-flap"></div>
        <div class="envelope-body"></div>
        <div class="envelope-letter">
          <span class="envelope-letter-text">${escapeHtml(slide.headline)}</span>
        </div>
      `;
      const copy = document.createElement("div");
      copy.className = "cover-copy";
      copy.innerHTML = `
        <h2 class="slide-headline">${escapeHtml(slide.headline)}</h2>
        <p class="slide-caption">${escapeHtml(slide.caption)}</p>
        <button type="button" class="btn btn-primary btn-open-card">Open Card</button>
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
      el.classList.add(
        slide.type === "text" ? "slide--text" : "slide--typography"
      );
      let html = "";
      if (slide.stat) {
        html += `<p class="slide-stat">${escapeHtml(slide.stat)}</p>`;
      }
      html += `<h2 class="slide-headline">${escapeHtml(slide.headline || "")}</h2>`;
      if (slide.caption) {
        html += `<p class="slide-caption">${escapeHtml(slide.caption)}</p>`;
      }
      el.innerHTML = html;
    } else if (slide.type === "photo" || slide.type === "photo-full") {
      el.classList.add("slide--photo");
      if (slide.type === "photo-full") el.classList.add("slide--photo-full");
      const overlay = slide.type === "photo" && slide.captionMode === "overlay";
      el.appendChild(
        createPhotoFrame(slide, {
          overlay,
          fullBleed: slide.type === "photo-full",
        })
      );
    } else if (slide.type === "gift") {
      el.classList.add("slide--gift");
      const gift = CARD_CONFIG.gift;
      const useReveal = Boolean(giftRevealConfig());
      const codeText = useReveal
        ? "Loading your code…"
        : escapeHtml(gift.code || "");
      const codeClass = useReveal ? "gift-code gift-code--loading" : "gift-code";
      const actionsClass = useReveal ? "gift-actions is-disabled" : "gift-actions";
      el.innerHTML = `
        <span class="gift-badge">Your gift</span>
        <h2 class="slide-headline">${escapeHtml(slide.headline)}</h2>
        <p class="slide-caption">${escapeHtml(slide.caption)}</p>
        <p class="gift-title" data-gift-title>${escapeHtml(gift.title)}</p>
        <div class="gift-code-wrap">
          <code class="${codeClass}" id="gift-code-${index}" data-gift-code>${codeText}</code>
        </div>
        <div class="${actionsClass}" data-gift-actions>
          <button type="button" class="btn btn-secondary btn-copy" data-code="${useReveal ? "" : escapeHtml(gift.code || "")}" ${useReveal ? "disabled" : ""}>Copy Code</button>
          <a class="btn btn-primary" data-gift-redeem href="${escapeHtml(gift.redeemUrl)}" target="_blank" rel="noopener noreferrer">Redeem on Google Play</a>
        </div>
        <p class="gift-helper" data-gift-helper>${escapeHtml(gift.helperNote)}</p>
      `;
      el.querySelector(".btn-copy").addEventListener("click", handleCopyCode);
      el.dataset.giftLoaded = useReveal ? "pending" : "static";
    }

    return el;
  }

  function openEnvelope(slideEl, envelopeEl) {
    if (coverOpened || isTransitioning) return;
    envelopeEl.classList.add("is-opening");
    setTimeout(() => envelopeEl.classList.add("is-open"), 400);
    coverOpened = true;
    updateNavVisibility();
    setTimeout(() => {
      if (currentIndex === 0) goTo(1, "forward");
    }, 750);
  }

  function applyGiftPayload(slideEl, payload) {
    if (payload.error || !payload.code) {
      slideEl.dataset.giftLoaded = "error";
      const codeEl = slideEl.querySelector("[data-gift-code]");
      if (codeEl) {
        codeEl.textContent =
          payload.error === "unauthorized"
            ? "Could not verify access. Return to the start and enter the passcode again."
            : "Could not load your gift code. Try again in a moment.";
        codeEl.classList.remove("gift-code--loading");
        codeEl.classList.add("gift-code--error");
      }
      return;
    }

    slideEl.dataset.giftLoaded = "done";
    const code = payload.code;
    const title = payload.title || CARD_CONFIG.gift.title;
    const redeemUrl = payload.redeemUrl || CARD_CONFIG.gift.redeemUrl;
    const helperNote = payload.helperNote || CARD_CONFIG.gift.helperNote;

    const titleEl = slideEl.querySelector("[data-gift-title]");
    const codeEl = slideEl.querySelector("[data-gift-code]");
    const helperEl = slideEl.querySelector("[data-gift-helper]");
    const redeemEl = slideEl.querySelector("[data-gift-redeem]");
    const actions = slideEl.querySelector("[data-gift-actions]");
    const copyBtn = slideEl.querySelector(".btn-copy");

    if (titleEl) titleEl.textContent = title;
    if (codeEl) {
      codeEl.textContent = code;
      codeEl.classList.remove("gift-code--loading", "gift-code--error");
    }
    if (helperEl) helperEl.textContent = helperNote;
    if (redeemEl) redeemEl.href = redeemUrl;
    if (copyBtn) {
      copyBtn.dataset.code = code;
      copyBtn.disabled = false;
    }
    if (actions) actions.classList.remove("is-disabled");

    fireGiftConfetti();
  }

  function loadGiftForActiveSlide() {
    const slideEl = slideElements[currentIndex];
    const slide = expandedSlides[currentIndex];
    if (!slideEl || slide?.type !== "gift") return;
    if (!giftRevealConfig()) return;
    if (slideEl.dataset.giftLoaded === "done" || slideEl.dataset.giftLoaded === "error") return;
    if (giftRevealInFlight) return;

    giftRevealInFlight = true;
    fetchGiftReveal()
      .then((data) => applyGiftPayload(slideEl, data))
      .catch(() => {
        applyGiftPayload(slideEl, { error: "network" });
      })
      .finally(() => {
        giftRevealInFlight = false;
      });
  }

  function handleCopyCode(e) {
    const btn = e.currentTarget;
    const code = btn.dataset.code || CARD_CONFIG.gift.code || "";
    if (!code) return;
    const showCopied = () => {
      const prev = btn.textContent;
      btn.textContent = "Copied!";
      btn.classList.add("is-copied");
      setTimeout(() => {
        btn.textContent = prev;
        btn.classList.remove("is-copied");
      }, 2000);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).then(showCopied).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
    function fallbackCopy() {
      const ta = document.createElement("textarea");
      ta.value = code;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        showCopied();
      } catch {
        /* ignore */
      }
      document.body.removeChild(ta);
    }
  }

  function fireGiftConfetti() {
    if (giftConfettiFired || typeof confetti !== "function") return;
    giftConfettiFired = true;
    const colors = ["#eab308", "#facc15", "#0f172a", "#fafaf9"];
    confetti({
      particleCount: 120,
      spread: 70,
      origin: { y: 0.55 },
      colors,
    });
    setTimeout(() => {
      confetti({
        particleCount: 60,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
        colors,
      });
      confetti({
        particleCount: 60,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
        colors,
      });
    }, 200);
  }

  function buildProgressBar(count) {
    progressBar.innerHTML = "";
    for (let i = 0; i < count; i++) {
      const seg = document.createElement("div");
      seg.className = "progress-segment";
      seg.innerHTML = '<div class="progress-fill"></div>';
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
    const valid = [
      "fade",
      "slide-down",
      "slide-up",
      "slide-left",
      "slide-right",
      "flip-away",
    ];
    const name = valid.includes(t) ? t : "fade";
    return direction === "enter" ? `enter-${name}` : `exit-${name}`;
  }

  function goTo(targetIndex, direction) {
    if (
      isTransitioning ||
      targetIndex < 0 ||
      targetIndex >= slideElements.length ||
      targetIndex === currentIndex
    ) {
      return;
    }
    if (currentIndex === 0 && !coverOpened && targetIndex > 0) {
      return;
    }

    isTransitioning = true;
    const outgoing = slideElements[currentIndex];
    const incoming = slideElements[targetIndex];
    const outSlide = expandedSlides[currentIndex];
    const inSlide = expandedSlides[targetIndex];

    outgoing.classList.add("is-exiting");
    outgoing.classList.remove("is-active");
    outgoing.classList.add(transitionName(outSlide, "exit"));
    outgoing.setAttribute("aria-hidden", "true");

    incoming.classList.add("is-active");
    incoming.classList.add(transitionName(inSlide, "enter"));
    incoming.setAttribute("aria-hidden", "false");

    const finish = () => {
      outgoing.classList.remove("is-exiting");
      [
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
      ].forEach((c) => {
        outgoing.classList.remove(c);
        incoming.classList.remove(c);
      });
      currentIndex = targetIndex;
      updateProgressBar(currentIndex);
      updateNavButtons();
      preloadAdjacent(currentIndex);
      if (expandedSlides[currentIndex]?.type === "gift") {
        if (giftRevealConfig()) {
          loadGiftForActiveSlide();
        } else {
          fireGiftConfetti();
        }
      }
      isTransitioning = false;
    };

    setTimeout(finish, TRANSITION_MS);
  }

  function updateNavButtons() {
    btnBack.disabled = currentIndex <= 0 || isTransitioning;
    const onCover = currentIndex === 0 && !coverOpened;
    const onLast = currentIndex >= slideElements.length - 1;
    btnNext.disabled = isTransitioning || onCover;
    btnNext.textContent = onLast ? "Done" : "Next";
    updateNavVisibility();
  }

  function updateNavVisibility() {
    const hide = currentIndex === 0 && !coverOpened;
    document.querySelector(".nav-controls").style.visibility = hide
      ? "hidden"
      : "visible";
  }

  function initSlides() {
    expandedSlides = expandSlides(CARD_CONFIG.slides);
    buildProgressBar(expandedSlides.length);
    slidesTrack.innerHTML = "";
    slideElements = expandedSlides.map((slide, i) => {
      const el = buildSlideElement(slide, i);
      if (i === 0) {
        el.classList.add("is-active");
        el.setAttribute("aria-hidden", "false");
      }
      slidesTrack.appendChild(el);
      if (slide.file) preloadImage(slide.file);
      return el;
    });
    updateProgressBar(0);
    updateNavButtons();
    preloadAdjacent(0);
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
            gateError.classList.remove("hidden");
            gateInput.select();
          });
        return;
      }

      gateError.classList.remove("hidden");
      gateInput.select();
    });
  }

  btnNext.addEventListener("click", () => {
    if (currentIndex < slideElements.length - 1) {
      goTo(currentIndex + 1, "forward");
    }
  });

  btnBack.addEventListener("click", () => {
    if (currentIndex > 0) {
      goTo(currentIndex - 1, "backward");
    }
  });

  document.addEventListener("keydown", (e) => {
    if (viewer.classList.contains("hidden")) return;
    if (e.key === "ArrowRight" || e.key === " ") {
      e.preventDefault();
      if (currentIndex < slideElements.length - 1) {
        goTo(currentIndex + 1, "forward");
      }
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (currentIndex > 0) {
        goTo(currentIndex - 1, "backward");
      }
    }
  });

  let touchStartX = 0;
  let touchStartY = 0;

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
    "touchend",
    (e) => {
      if (e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) < Math.abs(dy)) return;
      if (dx < 0 && currentIndex < slideElements.length - 1) {
        goTo(currentIndex + 1, "forward");
      } else if (dx > 0 && currentIndex > 0) {
        goTo(currentIndex - 1, "backward");
      }
    },
    { passive: true }
  );

  initGate();
})();