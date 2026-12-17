// Clean URL Routing & Hashtag-Free Smooth Navigation
(function () {
    "use strict";

    const isFileProtocol = window.location.protocol === "file:";
    const HOME_PATHS = ["/", "/index.html", "/ourwork", "/our-work", "/book-a-call", "/contact"];
    const ROUTE_TO_SELECTOR = {
        "/ourwork": "#work",
        "/our-work": "#work",
        "/book-a-call": "#book-a-call",
        "/contact": "#footer"
    };
    const HASH_TO_ROUTE = {
        "#work": "/ourwork",
        "#book-a-call": "/book-a-call",
        "#footer": "/contact"
    };
    const HASH_TO_SELECTOR = {
        "#work": "#work",
        "#book-a-call": "#book-a-call",
        "#footer": "#footer"
    };

    function normalizePath(pathname) {
        if (!pathname || pathname === "/index.html") return "/";
        const stripped = pathname.replace(/\/+$/, "");
        return stripped || "/";
    }

    function isHomePage() {
        if (isFileProtocol) {
            return /(^|[\\/])index\.html$/i.test(window.location.pathname);
        }
        return HOME_PATHS.includes(normalizePath(window.location.pathname));
    }

    function getTargetSelectorForLocation() {
        try {
            const stored = sessionStorage.getItem("om_scroll_target");
            if (stored) {
                sessionStorage.removeItem("om_scroll_target");
                return stored;
            }
        } catch (_) {}

        const hash = window.location.hash;
        if (hash && hash !== "#") {
            if (!isFileProtocol && HASH_TO_ROUTE[hash] && isHomePage()) {
                history.replaceState(null, "", HASH_TO_ROUTE[hash]);
            } else if (!isFileProtocol) {
                history.replaceState(null, "", normalizePath(window.location.pathname) + window.location.search);
            }
            return HASH_TO_SELECTOR[hash] || hash;
        }

        const norm = normalizePath(window.location.pathname);
        return ROUTE_TO_SELECTOR[norm] || null;
    }

    function scrollToSelector(selector, behavior) {
        if (!selector) {
            window.scrollTo({ top: 0, behavior: behavior || "smooth" });
            return;
        }
        const target = document.querySelector(selector);
        if (!target) return;

        if (selector === "#book-a-call" && isHomePage()) {
            const offset = 220;
            const targetPos = target.getBoundingClientRect().top + window.scrollY - offset;
            window.scrollTo({ top: targetPos, behavior: behavior || "smooth" });
        } else {
            target.scrollIntoView({ behavior: behavior || "smooth", block: "start" });
        }
    }

    // Normalize explicit .html URLs cleanly when hosted on HTTP(S) while preserving query strings
    if (!isFileProtocol) {
        const norm = normalizePath(window.location.pathname);
        const search = window.location.search || "";
        if (norm === "/services.html") {
            history.replaceState(null, "", "/services" + search);
        } else if (norm === "/why-us.html") {
            history.replaceState(null, "", "/why-us" + search);
        } else if (norm === "/launch-vault.html") {
            history.replaceState(null, "", "/launch-vault" + search);
        } else if (norm === "/blog.html") {
            history.replaceState(null, "", "/blog" + search);
        } else if (window.location.pathname === "/index.html") {
            history.replaceState(null, "", "/" + search);
        }
    }

    const prefetched = new Set();

    function canPrefetch() {
        if (isFileProtocol) return false;
        const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
        if (conn && (conn.saveData || conn.effectiveType === "slow-2g" || conn.effectiveType === "2g")) {
            return false;
        }
        return true;
    }

    function prefetchRoute(route) {
        if (!canPrefetch()) return;
        const clean = normalizePath(route);
        if (clean !== "/" && clean !== "/services" && clean !== "/why-us" && clean !== "/launch-vault" && clean !== "/blog") return;
        if (clean === normalizePath(window.location.pathname) || prefetched.has(clean)) return;
        prefetched.add(clean);

        if (document.head) {
            const link = document.createElement("link");
            link.rel = "prefetch";
            link.as = "document";
            link.href = clean;
            document.head.appendChild(link);
        }
        try {
            fetch(clean, { credentials: "same-origin", priority: "low" }).catch(() => {});
        } catch (_) {}
    }

    // Expose target resolver for GSAP initial reveal before DOMContentLoaded finishes
    window.__omTargetSelector = getTargetSelectorForLocation();
    window.__omIsWorkEntry = window.__omTargetSelector === "#work";

    document.addEventListener("DOMContentLoaded", () => {
        // Fallback position check if a non-home subpage had an initial target
        if (window.__omTargetSelector && !isHomePage()) {
            scrollToSelector(window.__omTargetSelector, "auto");
        }

        // Prefetch subpages smoothly on hover/touchstart and idle so menu switches feel instant
        document.querySelectorAll("a[href]").forEach((anchor) => {
            const rawHref = anchor.getAttribute("href");
            if (!rawHref || rawHref.startsWith("http") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) return;

            if (rawHref.startsWith("/")) {
                const warm = () => prefetchRoute(rawHref === "/ourwork" || rawHref === "/our-work" || rawHref === "/book-a-call" || rawHref === "/contact" ? "/" : rawHref);
                anchor.addEventListener("pointerenter", warm, { passive: true, once: true });
                anchor.addEventListener("touchstart", warm, { passive: true, once: true });
                anchor.addEventListener("focus", warm, { once: true });
            }

            anchor.addEventListener("click", function (e) {
                // Case 1: In-page hash links (e.g. #book-a-call or #footer on subpages)
                if (rawHref.startsWith("#")) {
                    if (rawHref === "#") return;
                    const target = document.querySelector(rawHref);
                    if (target) {
                        e.preventDefault();
                        scrollToSelector(rawHref, "smooth");
                        if (!isFileProtocol && window.location.hash) {
                            history.replaceState(null, "", normalizePath(window.location.pathname) + window.location.search);
                        }
                    }
                    return;
                }

                // Case 2: Root-relative clean paths (/, /services, /why-us, /ourwork, /book-a-call, /contact)
                if (!rawHref.startsWith("/")) return;

                const cleanRoute = normalizePath(rawHref);
                const sectionSelector = ROUTE_TO_SELECTOR[cleanRoute];

                if (isFileProtocol) {
                    e.preventDefault();
                    if (cleanRoute === "/services") {
                        window.location.href = "services.html";
                    } else if (cleanRoute === "/why-us") {
                        window.location.href = "why-us.html";
                    } else if (cleanRoute === "/launch-vault") {
                        window.location.href = "launch-vault.html";
                    } else if (cleanRoute === "/blog") {
                        window.location.href = "blog.html";
                    } else if (isHomePage()) {
                        scrollToSelector(sectionSelector || null, "smooth");
                    } else if ((cleanRoute === "/book-a-call" || cleanRoute === "/contact") && sectionSelector && document.querySelector(sectionSelector)) {
                        scrollToSelector(sectionSelector, "smooth");
                    } else {
                        try {
                            if (sectionSelector) sessionStorage.setItem("om_scroll_target", sectionSelector);
                        } catch (_) {}
                        window.location.href = "index.html";
                    }
                    return;
                }

                // On HTTP(S): handle Home section transitions smoothly without page reload or #hashtags
                if (isHomePage() && (cleanRoute === "/" || sectionSelector)) {
                    e.preventDefault();
                    scrollToSelector(sectionSelector || null, "smooth");
                    if (normalizePath(window.location.pathname) !== cleanRoute) {
                        history.pushState({ selector: sectionSelector || null }, "", cleanRoute);
                    }
                    return;
                }

                // On subpages (/services, /why-us): smoothly scroll to in-page booking/footer sections while keeping clean subpage URL
                if (!isHomePage() && (cleanRoute === "/book-a-call" || cleanRoute === "/contact") && sectionSelector && document.querySelector(sectionSelector)) {
                    e.preventDefault();
                    scrollToSelector(sectionSelector, "smooth");
                }
            });
        });

        window.addEventListener("popstate", () => {
            if (isFileProtocol || !isHomePage()) return;
            const norm = normalizePath(window.location.pathname);
            scrollToSelector(ROUTE_TO_SELECTOR[norm] || null, "smooth");
        });

        // Quietly warm sibling pages after load on fast connections for instant subpage clicks
        window.addEventListener("load", () => {
            if (!canPrefetch()) return;
            const warmSiblings = () => {
                ["/services", "/why-us", "/launch-vault", "/blog", "/"].forEach(prefetchRoute);
            };
            if ("requestIdleCallback" in window) {
                window.requestIdleCallback(warmSiblings, { timeout: 2000 });
            } else {
                setTimeout(warmSiblings, 900);
            }
        }, { once: true });
    });

    // Neutralize third-party Netlify badge injections
    const killNlBadge = () => {
        document.querySelectorAll("#nl-badge-frame, #nl-hud-frame, iframe[title*='Netlify']").forEach(el => el.remove());
    };
    if (typeof MutationObserver !== "undefined" && document.documentElement) {
        new MutationObserver((mutations) => {
            for (const m of mutations) {
                for (const node of m.addedNodes) {
                    if (node && (node.id === "nl-badge-frame" || node.id === "nl-hud-frame" || (node.tagName === "IFRAME" && (node.title || "").includes("Netlify")))) {
                        node.remove();
                    }
                }
            }
        }).observe(document.documentElement, { childList: true, subtree: true });
    }
    window.addEventListener("DOMContentLoaded", killNlBadge);
    window.addEventListener("load", killNlBadge);
})();
