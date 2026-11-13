// Lightweight Vimeo Player Sync, Auto-Pause & Mobile 1-Tap Controls
(function () {
    "use strict";

    const ICONS = {
        play: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>',
        pause: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>',
        muted: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>',
        unmuted: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
        expand: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>'
    };

    let modalEl = null;
    let activeModalPlayer = null;
    let restoreInlinePlay = null;

    function extractVimeoId(src) {
        const match = String(src || "").match(/player\.vimeo\.com\/video\/(\d+)/);
        return match ? match[1] : null;
    }

    function getVideoTitle(iframe) {
        const card = iframe.closest(".card-3d");
        const heading = card ? card.querySelector("h3") : null;
        return heading ? heading.innerText.replace(/\s+/g, " ").trim() : "Orbit Motions";
    }

    function closeModal() {
        if (!modalEl) return;
        if (activeModalPlayer) {
            activeModalPlayer.destroy().catch(() => {});
            activeModalPlayer = null;
        }
        const host = modalEl.querySelector(".om-modal-stage");
        if (host) host.innerHTML = "";
        modalEl.classList.remove("is-open");
        document.documentElement.style.overflow = "";
        if (typeof restoreInlinePlay === "function") {
            restoreInlinePlay();
            restoreInlinePlay = null;
        }
    }

    function ensureModal() {
        if (modalEl) return modalEl;
        modalEl = document.createElement("div");
        modalEl.id = "om-video-modal";
        modalEl.setAttribute("role", "dialog");
        modalEl.setAttribute("aria-modal", "true");
        modalEl.innerHTML =
            '<div class="om-modal-header">' +
                '<span class="om-modal-title"></span>' +
                '<button type="button" class="om-modal-close" aria-label="Close fullscreen video">' +
                    '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>' +
                '</button>' +
            '</div>' +
            '<div class="om-modal-stage"></div>' +
            '<p class="om-modal-hint">Rotate phone sideways for full-width landscape view</p>';
        document.body.appendChild(modalEl);

        modalEl.querySelector(".om-modal-close").addEventListener("click", closeModal);
        modalEl.addEventListener("click", (e) => {
            if (e.target === modalEl) closeModal();
        });
        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && modalEl.classList.contains("is-open")) closeModal();
        });
        return modalEl;
    }

    function openTheaterModal(vimeoId, title, startTime, onCloseRestore) {
        const modal = ensureModal();
        const titleEl = modal.querySelector(".om-modal-title");
        const stage = modal.querySelector(".om-modal-stage");
        if (titleEl) titleEl.textContent = title;
        restoreInlinePlay = onCloseRestore;

        stage.innerHTML = "";
        const iframe = document.createElement("iframe");
        iframe.src = "https://player.vimeo.com/video/" + vimeoId +
            "?autoplay=1&muted=0&loop=1&title=0&byline=0&portrait=0&dnt=1&playsinline=1";
        iframe.allow = "autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; web-share";
        iframe.allowFullscreen = true;
        iframe.setAttribute("frameborder", "0");
        stage.appendChild(iframe);

        modal.classList.add("is-open");
        document.documentElement.style.overflow = "hidden";

        if (typeof Vimeo !== "undefined" && Vimeo.Player) {
            activeModalPlayer = new Vimeo.Player(iframe);
            if (startTime > 0.5) {
                activeModalPlayer.setCurrentTime(startTime).catch(() => {});
            }
            activeModalPlayer.setMuted(false).catch(() => {});
            activeModalPlayer.setVolume(1).catch(() => {});
        }
    }

    function initVimeoControllers() {
        if (typeof Vimeo === "undefined" || !Vimeo.Player) return;
        const iframes = document.querySelectorAll('iframe[src*="player.vimeo.com"]');
        if (!iframes.length) return;

        const players = new Map();

        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                const iframe = entry.target;
                const state = players.get(iframe);
                if (!state) return;

                const isBackgroundLoop = iframe.src.includes("background=1") || iframe.src.includes("autoplay=1&muted=1");
                if (entry.isIntersecting) {
                    if (isBackgroundLoop && !state.userPaused) {
                        state.player.play().catch(() => {});
                    }
                } else {
                    state.player.pause().catch(() => {});
                }
            });
        }, { threshold: 0.2 });

        iframes.forEach((iframe) => {
            if (iframe.dataset.vimeoBound) return;
            iframe.dataset.vimeoBound = "1";

            const player = new Vimeo.Player(iframe);
            const state = {
                player,
                isPaused: false,
                isMuted: iframe.src.includes("muted=1"),
                userPaused: false,
                lastTime: 0
            };
            players.set(iframe, state);
            observer.observe(iframe);

            const frameWrap = iframe.parentElement;
            if (!frameWrap || !frameWrap.parentElement) return;

            const isHeroVsl = Boolean(iframe.closest("#vsl-wrapper"));
            frameWrap.classList.add("has-mobile-video-bar");

            const bar = document.createElement("div");
            bar.className = "mobile-video-bar" + (isHeroVsl ? " mobile-video-bar--hero" : "");

            const playBtn = document.createElement("button");
            playBtn.type = "button";
            playBtn.className = "mv-btn mv-btn-play";
            playBtn.setAttribute("aria-label", "Play or pause video");

            const muteBtn = document.createElement("button");
            muteBtn.type = "button";
            muteBtn.className = "mv-btn mv-btn-mute";
            muteBtn.setAttribute("aria-label", "Mute or unmute video");

            const fullBtn = document.createElement("button");
            fullBtn.type = "button";
            fullBtn.className = "mv-btn mv-btn-full";
            fullBtn.setAttribute("aria-label", "Watch video in fullscreen");
            fullBtn.innerHTML = ICONS.expand + '<span>Fullscreen</span>';

            function renderPlayBtn() {
                if (state.isPaused) {
                    playBtn.innerHTML = ICONS.play + '<span>Play</span>';
                    playBtn.classList.add("is-active");
                } else {
                    playBtn.innerHTML = ICONS.pause + '<span>Pause</span>';
                    playBtn.classList.remove("is-active");
                }
            }

            function renderMuteBtn() {
                if (state.isMuted) {
                    muteBtn.innerHTML = ICONS.muted + '<span>Unmute</span>';
                    muteBtn.classList.remove("is-active");
                } else {
                    muteBtn.innerHTML = ICONS.unmuted + '<span>Mute</span>';
                    muteBtn.classList.add("is-active");
                }
            }
            state.renderMute = renderMuteBtn;

            renderPlayBtn();
            renderMuteBtn();

            player.on("play", () => {
                state.isPaused = false;
                renderPlayBtn();
            });
            player.on("pause", () => {
                state.isPaused = true;
                renderPlayBtn();
            });
            player.on("volumechange", (data) => {
                state.isMuted = Boolean(data && (data.muted || data.volume === 0));
                renderMuteBtn();
            });
            player.on("timeupdate", (data) => {
                if (data && typeof data.seconds === "number") {
                    state.lastTime = data.seconds;
                }
            });

            playBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                playBtn.blur();
                if (state.isPaused) {
                    state.userPaused = false;
                    player.play().then(() => {
                        state.isPaused = false;
                        renderPlayBtn();
                    }).catch(() => {});
                } else {
                    state.userPaused = true;
                    player.pause().then(() => {
                        state.isPaused = true;
                        renderPlayBtn();
                    }).catch(() => {});
                }
            });

            muteBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                muteBtn.blur();
                if (state.isMuted) {
                    // Mute other videos so two players never talk over each other
                    players.forEach((other, otherIframe) => {
                        if (otherIframe !== iframe && !other.isMuted) {
                            other.player.setMuted(true).then(() => {
                                other.isMuted = true;
                                if (other.renderMute) other.renderMute();
                            }).catch(() => {});
                        }
                    });
                    state.userPaused = false;
                    player.setVolume(1).catch(() => {});
                    player.setMuted(false).then(() => {
                        state.isMuted = false;
                        renderMuteBtn();
                    }).catch(() => {});
                    if (state.isPaused) player.play().catch(() => {});
                } else {
                    player.setMuted(true).then(() => {
                        state.isMuted = true;
                        renderMuteBtn();
                    }).catch(() => {});
                }
            });

            fullBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                fullBtn.blur();
                const vimeoId = extractVimeoId(iframe.src);
                if (!vimeoId) return;

                const wasPlaying = !state.isPaused;
                players.forEach((other) => other.player.pause().catch(() => {}));

                openTheaterModal(vimeoId, getVideoTitle(iframe), state.lastTime, () => {
                    if (wasPlaying && !state.userPaused) {
                        player.play().catch(() => {});
                    }
                });
            });

            bar.appendChild(playBtn);
            bar.appendChild(muteBtn);
            bar.appendChild(fullBtn);
            frameWrap.insertAdjacentElement("afterend", bar);
        });
    }

    window.__omInitVimeoControllers = initVimeoControllers;

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initVimeoControllers);
    } else {
        initVimeoControllers();
    }
})();
