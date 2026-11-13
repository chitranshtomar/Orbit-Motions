// Lazy-load Cal.com inline scheduler when #book-a-call approaches viewport or CTA is clicked
(function () {
    "use strict";

    let calTriggered = false;

    function loadCalEmbed() {
        if (calTriggered) return;
        const container = document.getElementById("my-cal-inline-30min");
        if (!container) return;
        calTriggered = true;

        (function (C, A, L) {
            const p = function (a, ar) { a.q.push(ar); };
            const d = C.document;
            C.Cal = C.Cal || function () {
                const cal = C.Cal;
                const ar = arguments;
                if (!cal.loaded) {
                    cal.ns = {};
                    cal.q = cal.q || [];
                    const s = d.createElement("script");
                    s.src = A;
                    s.async = true;
                    d.head.appendChild(s);
                    cal.loaded = true;
                }
                if (ar[0] === L) {
                    const api = function () { p(api, arguments); };
                    const namespace = ar[1];
                    api.q = api.q || [];
                    if (typeof namespace === "string") {
                        cal.ns[namespace] = cal.ns[namespace] || api;
                        p(cal.ns[namespace], ar);
                        p(cal, ["initNamespace", namespace]);
                    } else {
                        p(cal, ar);
                    }
                    return;
                }
                p(cal, ar);
            };
        })(window, "https://app.cal.com/embed/embed.js", "init");

        window.Cal("init", "30min", { origin: "https://app.cal.com" });
        window.Cal.config = window.Cal.config || {};
        window.Cal.config.forwardQueryParams = true;

        window.Cal.ns["30min"]("inline", {
            elementOrSelector: "#my-cal-inline-30min",
            config: { layout: "month_view", useSlotsViewOnSmallScreen: "true", theme: "dark" },
            calLink: "chitransh-tomar/30min"
        });

        window.Cal.ns["30min"]("ui", {
            theme: "dark",
            hideEventTypeDetails: false,
            layout: "month_view"
        });
    }

    function initLazyCal() {
        const section = document.getElementById("book-a-call") || document.getElementById("my-cal-inline-30min");
        if (!section) return;

        // If user landed directly on /book-a-call, load immediately
        if (window.__omTargetSelector === "#book-a-call") {
            loadCalEmbed();
            return;
        }

        // Warm Cal immediately when user clicks any Book-a-Call CTA
        document.querySelectorAll('a[href="/book-a-call"], #hero-book-button').forEach((btn) => {
            btn.addEventListener("click", loadCalEmbed, { once: true });
        });

        if ("IntersectionObserver" in window) {
            const io = new IntersectionObserver((entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    io.disconnect();
                    loadCalEmbed();
                }
            }, { rootMargin: "1000px 0px" });
            io.observe(section);
        } else {
            setTimeout(loadCalEmbed, 2000);
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initLazyCal);
    } else {
        initLazyCal();
    }
})();
