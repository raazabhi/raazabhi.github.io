document.addEventListener("DOMContentLoaded", () => {
    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finePointerQuery = window.matchMedia("(any-pointer: fine)");
    const coarsePointerQuery = window.matchMedia("(pointer: coarse)");

    function refreshEnv() {
        if (typeof window.updatePortfolioLayout === "function") {
            return window.updatePortfolioLayout();
        }
        return {
            isMobileDevice: document.documentElement.classList.contains("device-mobile"),
            isSlideLayout: document.documentElement.classList.contains("layout-slides"),
            isPortraitLayout: document.documentElement.classList.contains("layout-portrait")
        };
    }

    function isSlideMode() {
        return document.documentElement.classList.contains("layout-slides");
    }

    function isMobileDeviceMode() {
        return document.documentElement.classList.contains("device-mobile");
    }

    function isPortraitMode() {
        return document.documentElement.classList.contains("layout-portrait");
    }

    refreshEnv();

    const header = document.querySelector(".header");
    const hamburger = document.querySelector(".hamburger");
    const navMenu = document.querySelector(".nav-menu");
    const navLinks = Array.from(document.querySelectorAll(".nav-link"));
    const hashLinks = Array.from(document.querySelectorAll('a[href^="#"]'));
    const snapContainer = document.querySelector(".snap-container");
    const sections = Array.from(document.querySelectorAll(".snap-section"));
    const slideDots = Array.from(document.querySelectorAll(".slide-dot"));

    let currentSectionIndex = 0;
    let isAnimating = false;
    let animFrameId = null;
    let programmaticMobileLockUntil = 0;

    // --- Mobile Navigation ---
    function setMobileMenuOpen(open) {
        if (!hamburger || !navMenu) return;
        hamburger.classList.toggle("active", open);
        navMenu.classList.toggle("active", open);
        hamburger.setAttribute("aria-expanded", String(open));
        document.body.classList.toggle("menu-open", open);
    }

    if (hamburger && navMenu) {
        hamburger.addEventListener("click", () => {
            setMobileMenuOpen(!hamburger.classList.contains("active"));
        });
    }

    // --- Project Detail Panel (Desktop Hover + Click) & Inline Mobile Portrait Cards ---
    const hoverBackdrop = document.getElementById("hoverBackdrop");
    const hoverPanel = document.getElementById("hoverPanel");
    const hoverCloseBtn = document.getElementById("hoverCloseBtn");
    const hoverTitle = document.getElementById("hoverTitle");
    const hoverTech = document.getElementById("hoverTech");
    const hoverShortDesc = document.getElementById("hoverShortDesc");
    const hoverExtendedDesc = document.getElementById("hoverExtendedDesc");
    const projectCards = Array.from(document.querySelectorAll(".project-card"));
    const projectsGrid = document.querySelector(".projects-grid");

    let activeCard = null;
    let isPanelPinned = false;
    let hoverTimeout = null;
    let hideTimeout = null;

    function toggleMobileCardDetails(card, forceState) {
        const expanded = typeof forceState === "boolean"
            ? forceState
            : !card.classList.contains("mobile-expanded");
        card.classList.toggle("mobile-expanded", expanded);
        const btn = card.querySelector(".mobile-details-btn");
        if (btn) {
            btn.setAttribute("aria-expanded", String(expanded));
            btn.textContent = expanded ? "Hide details" : "View details";
        }
    }

    function collapseAllMobileCards() {
        projectCards.forEach(card => toggleMobileCardDetails(card, false));
    }

    function populateProjectPanel(card) {
        const title = card.querySelector("h4")?.textContent || "";
        const techHTML = card.querySelector(".project-tech")?.innerHTML || "";
        const shortDesc = card.querySelector(".project-content > p")?.textContent || "";
        const extendedNode = card.querySelector(".extended-details");
        const extendedHTML = extendedNode ? extendedNode.innerHTML : "<p>Details coming soon...</p>";

        hoverTitle.textContent = title;
        hoverTech.innerHTML = techHTML;
        hoverShortDesc.textContent = shortDesc;
        hoverExtendedDesc.innerHTML = extendedHTML;
        hoverPanel.scrollTop = 0;
    }

    function positionHoverPanel(cursorX, cursorY) {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const panelW = hoverPanel.offsetWidth || 430;
        const panelH = hoverPanel.offsetHeight || 400;
        const offset = 18;
        const minY = (header?.offsetHeight || 68) + 12;

        let x = cursorX + offset;
        if (x + panelW > vw - 20) {
            x = cursorX - panelW - offset;
        }
        if (x < 16) x = 16;

        let y = cursorY - 24;
        if (y + panelH > vh - 20) {
            y = vh - panelH - 20;
        }
        if (y < minY) y = minY;

        hoverPanel.style.left = `${x}px`;
        hoverPanel.style.top = `${y}px`;
    }

    function openProjectPanel(card, { pin = false, clientX = 0, clientY = 0 } = {}) {
        if (!hoverPanel || !card || isPortraitMode()) return;
        clearTimeout(hoverTimeout);
        clearTimeout(hideTimeout);

        if (activeCard && activeCard !== card) {
            activeCard.classList.remove("is-active");
        }
        activeCard = card;
        activeCard.classList.add("is-active");

        populateProjectPanel(card);
        isPanelPinned = pin;

        hoverPanel.classList.toggle("pinned", pin);
        hoverPanel.setAttribute("aria-modal", String(pin));
        hoverPanel.setAttribute("aria-hidden", "false");

        if (hoverBackdrop) {
            hoverBackdrop.classList.toggle("visible", pin);
            hoverBackdrop.setAttribute("aria-hidden", String(!pin));
        }

        if (!pin) {
            positionHoverPanel(clientX, clientY);
        }

        hoverPanel.classList.add("visible");
        if (pin) {
            hoverPanel.focus({ preventScroll: true });
        }
    }

    function closeProjectPanel({ restoreFocus = false } = {}) {
        clearTimeout(hoverTimeout);
        clearTimeout(hideTimeout);
        if (!hoverPanel) return;

        const previousCard = activeCard;
        hoverPanel.classList.remove("visible", "pinned");
        hoverPanel.setAttribute("aria-modal", "false");
        hoverPanel.setAttribute("aria-hidden", "true");

        if (hoverBackdrop) {
            hoverBackdrop.classList.remove("visible");
            hoverBackdrop.setAttribute("aria-hidden", "true");
        }

        if (activeCard) {
            activeCard.classList.remove("is-active");
            activeCard = null;
        }
        isPanelPinned = false;

        if (restoreFocus && previousCard) {
            previousCard.focus({ preventScroll: true });
        }
    }

    if (hoverPanel) {
        projectCards.forEach(card => {
            let lastX = 0;
            let lastY = 0;
            const mobileBtn = card.querySelector(".mobile-details-btn");

            card.addEventListener("pointerenter", (e) => {
                if (e.pointerType && e.pointerType !== "mouse") return;
                if (isPortraitMode() || isMobileDeviceMode() || !isSlideMode() || isPanelPinned) return;

                lastX = e.clientX;
                lastY = e.clientY;
                clearTimeout(hideTimeout);
                clearTimeout(hoverTimeout);
                hoverTimeout = setTimeout(() => {
                    openProjectPanel(card, { pin: false, clientX: lastX, clientY: lastY });
                }, 140);
            });

            card.addEventListener("pointermove", (e) => {
                if (e.pointerType && e.pointerType !== "mouse") return;
                lastX = e.clientX;
                lastY = e.clientY;
            });

            card.addEventListener("pointerleave", (e) => {
                if (e.pointerType && e.pointerType !== "mouse") return;
                clearTimeout(hoverTimeout);
                if (isPanelPinned) return;

                hideTimeout = setTimeout(() => {
                    closeProjectPanel();
                }, 280);
            });

            if (mobileBtn) {
                mobileBtn.addEventListener("click", (e) => {
                    e.stopPropagation();
                    toggleMobileCardDetails(card);
                });
            }

            card.addEventListener("click", (e) => {
                e.stopPropagation();
                if (isPortraitMode()) {
                    toggleMobileCardDetails(card);
                    return;
                }
                if (isPanelPinned && activeCard === card) {
                    closeProjectPanel();
                } else {
                    openProjectPanel(card, { pin: true });
                }
            });

            card.addEventListener("keydown", (e) => {
                if (e.target !== card) return;
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    if (isPortraitMode()) {
                        toggleMobileCardDetails(card);
                        return;
                    }
                    if (isPanelPinned && activeCard === card) {
                        closeProjectPanel();
                    } else {
                        openProjectPanel(card, { pin: true });
                    }
                }
            });
        });

        hoverPanel.addEventListener("mouseenter", () => {
            clearTimeout(hideTimeout);
        });

        hoverPanel.addEventListener("mouseleave", () => {
            if (isPanelPinned) return;
            hideTimeout = setTimeout(() => {
                closeProjectPanel();
            }, 260);
        });
    }

    if (hoverCloseBtn) {
        hoverCloseBtn.addEventListener("click", () => closeProjectPanel({ restoreFocus: true }));
    }
    if (hoverBackdrop) {
        hoverBackdrop.addEventListener("click", () => closeProjectPanel());
    }
    if (projectsGrid) {
        projectsGrid.addEventListener("scroll", () => {
            if (!isPanelPinned && hoverPanel?.classList.contains("visible")) {
                closeProjectPanel();
            }
        }, { passive: true });
    }

    // --- Slide State & Transitions ---
    function updateHeaderScrolled(scrollY) {
        if (!header) return;
        header.classList.toggle("scrolled", scrollY > 50);
    }

    function revealSection(section) {
        if (!section) return;
        section.querySelectorAll(".reveal").forEach(el => el.classList.add("active"));
    }

    function setActiveSlide(index) {
        if (sections.length === 0) return;
        const clamped = Math.max(0, Math.min(index, sections.length - 1));
        currentSectionIndex = clamped;

        const activeId = sections[clamped].id;
        navLinks.forEach(link => {
            const matches = link.getAttribute("href") === `#${activeId}`;
            link.classList.toggle("active", matches);
            if (matches) {
                link.setAttribute("aria-current", "page");
            } else {
                link.removeAttribute("aria-current");
            }
        });

        slideDots.forEach((dot, idx) => {
            const isActive = idx === clamped;
            dot.classList.toggle("active", isActive);
            if (isActive) {
                dot.setAttribute("aria-current", "true");
            } else {
                dot.removeAttribute("aria-current");
            }
        });

        revealSection(sections[clamped]);
    }

    function easeInOutCubic(t) {
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function animateDesktopScroll(targetTop, duration = 520) {
        if (!snapContainer) return;

        if (animFrameId !== null) {
            cancelAnimationFrame(animFrameId);
            animFrameId = null;
        }

        const startTop = snapContainer.scrollTop;
        const distance = targetTop - startTop;

        if (Math.abs(distance) < 1 || reducedMotionQuery.matches || duration <= 0) {
            snapContainer.scrollTop = targetTop;
            snapContainer.classList.remove("is-animating");
            isAnimating = false;
            updateHeaderScrolled(targetTop);
            return;
        }

        isAnimating = true;
        snapContainer.classList.add("is-animating");
        const startTime = performance.now();

        function step(now) {
            const elapsed = now - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const nextTop = startTop + distance * easeInOutCubic(progress);

            snapContainer.scrollTop = nextTop;
            updateHeaderScrolled(nextTop);

            if (progress < 1) {
                animFrameId = requestAnimationFrame(step);
            } else {
                snapContainer.scrollTop = targetTop;
                snapContainer.classList.remove("is-animating");
                isAnimating = false;
                animFrameId = null;
                updateHeaderScrolled(targetTop);
            }
        }

        animFrameId = requestAnimationFrame(step);
    }

    function goToSlide(targetIndex, { immediate = false } = {}) {
        if (sections.length === 0) return;
        const clamped = Math.max(0, Math.min(targetIndex, sections.length - 1));

        closeProjectPanel();
        setActiveSlide(clamped);

        const targetSection = sections[clamped];

        if (isSlideMode() && snapContainer) {
            const targetTop = targetSection.offsetTop;
            animateDesktopScroll(targetTop, immediate ? 0 : 520);
        } else {
            const targetTop = targetSection.getBoundingClientRect().top + window.scrollY;
            const behavior = immediate || reducedMotionQuery.matches ? "auto" : "smooth";
            programmaticMobileLockUntil = performance.now() + 750;
            window.scrollTo({ top: targetTop, behavior });
        }
    }

    // --- Link & Slide Dot Click Handlers ---
    hashLinks.forEach(link => {
        const href = link.getAttribute("href");
        if (!href || href.length < 2) return;
        const targetId = href.slice(1);
        const targetIndex = sections.findIndex(sec => sec.id === targetId);
        if (targetIndex === -1) return;

        link.addEventListener("click", (e) => {
            e.preventDefault();
            setMobileMenuOpen(false);
            goToSlide(targetIndex);
        });
    });

    slideDots.forEach((dot, index) => {
        dot.addEventListener("click", () => {
            goToSlide(index);
        });
    });

    // --- Desktop Wheel Navigation (Respects Internal Scrollables & Blocks Inertia Double-Skip) ---
    let lastWheelTime = 0;
    let lastWheelAbsDelta = 0;
    let lastWheelDirection = 0;
    let wheelGestureLockUntil = 0;
    let lastInternalScrollTime = 0;
    let lastSlideTriggerTime = 0;

    function shouldAllowInternalScroll(target, deltaY, now) {
        if (!(target instanceof Element)) return false;

        if (hoverPanel?.classList.contains("visible") && target.closest("#hoverPanel")) {
            return true;
        }

        const scrollable = target.closest(".scrollable-content");
        if (!scrollable) return false;

        const maxScroll = scrollable.scrollHeight - scrollable.clientHeight;
        if (maxScroll <= 2) return false;

        const canScrollDown = deltaY > 0 && scrollable.scrollTop < maxScroll - 2;
        const canScrollUp = deltaY < 0 && scrollable.scrollTop > 2;

        if (canScrollDown || canScrollUp) {
            lastInternalScrollTime = now;
            return true;
        }

        if (now - lastInternalScrollTime < 340) {
            return true;
        }

        return false;
    }

    if (snapContainer) {
        snapContainer.addEventListener("wheel", (e) => {
            if (!isSlideMode()) return;

            const now = performance.now();
            const deltaY = e.deltaY;
            const absDelta = Math.abs(deltaY);

            if (absDelta < 4 || Math.abs(e.deltaX) > absDelta) return;

            if (shouldAllowInternalScroll(e.target, deltaY, now)) {
                return;
            }

            e.preventDefault();

            const direction = deltaY > 0 ? 1 : -1;
            const timeSinceLastWheel = now - lastWheelTime;
            const isDirectionChanged = direction !== lastWheelDirection;
            const isDiscreteNotch = e.deltaMode !== 0 || absDelta >= 80;
            const isNewGesture =
                timeSinceLastWheel > 140 ||
                isDirectionChanged ||
                (now > wheelGestureLockUntil && absDelta > lastWheelAbsDelta * 1.7 && absDelta > 25);

            lastWheelTime = now;
            lastWheelAbsDelta = absDelta;
            lastWheelDirection = direction;

            if (isAnimating) {
                const allowFastDiscrete = isDiscreteNotch && timeSinceLastWheel > 140 && now > wheelGestureLockUntil;
                const allowReversal = isDirectionChanged && absDelta >= 20 && now - lastSlideTriggerTime > 180;
                if (!allowFastDiscrete && !allowReversal) {
                    return;
                }
            } else if (!isNewGesture) {
                return;
            }

            const nextIndex = currentSectionIndex + direction;
            if (nextIndex >= 0 && nextIndex < sections.length) {
                wheelGestureLockUntil = now + 380;
                lastSlideTriggerTime = now;
                goToSlide(nextIndex);
            }
        }, { passive: false });
    }

    // --- Keyboard Navigation ---
    function isEditableTarget(target) {
        if (!(target instanceof Element)) return false;
        return Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
    }

    function tryKeyboardScrollActiveContainer(key) {
        if (!["ArrowUp", "ArrowDown", "PageUp", "PageDown"].includes(key)) return false;

        const activeEl = document.activeElement;
        const currentSection = sections[currentSectionIndex];
        const container =
            (hoverPanel?.classList.contains("visible") && activeEl?.closest("#hoverPanel")) ||
            activeEl?.closest(".scrollable-content") ||
            currentSection?.querySelector(".scrollable-content");

        if (!container) return false;
        const maxScroll = container.scrollHeight - container.clientHeight;
        if (maxScroll <= 2) return false;

        const isDown = key === "ArrowDown" || key === "PageDown";
        const canScroll = isDown ? container.scrollTop < maxScroll - 2 : container.scrollTop > 2;
        if (!canScroll) return false;

        const step = key.startsWith("Page") ? container.clientHeight * 0.8 : 96;
        container.scrollBy({
            top: isDown ? step : -step,
            behavior: reducedMotionQuery.matches ? "auto" : "smooth"
        });
        return true;
    }

    window.addEventListener("keydown", (e) => {
        if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
        if (isEditableTarget(e.target)) return;

        if (e.key === "Escape") {
            if (hoverPanel?.classList.contains("visible")) {
                closeProjectPanel({ restoreFocus: true });
            } else if (navMenu?.classList.contains("active")) {
                setMobileMenuOpen(false);
            }
            return;
        }

        if (!isSlideMode()) return;

        if (isPanelPinned && hoverPanel?.classList.contains("visible")) {
            if (["ArrowUp", "ArrowDown", "PageUp", "PageDown"].includes(e.key)) {
                const isDown = e.key === "ArrowDown" || e.key === "PageDown";
                const step = e.key.startsWith("Page") ? hoverPanel.clientHeight * 0.8 : 96;
                e.preventDefault();
                hoverPanel.scrollBy({
                    top: isDown ? step : -step,
                    behavior: reducedMotionQuery.matches ? "auto" : "smooth"
                });
            }
            return;
        }

        if (tryKeyboardScrollActiveContainer(e.key)) {
            e.preventDefault();
            return;
        }

        if (["ArrowUp", "ArrowLeft", "PageUp"].includes(e.key)) {
            e.preventDefault();
            goToSlide(currentSectionIndex - 1);
        } else if (["ArrowDown", "ArrowRight", "PageDown"].includes(e.key)) {
            e.preventDefault();
            goToSlide(currentSectionIndex + 1);
        } else if (e.key === "Home") {
            e.preventDefault();
            goToSlide(0);
        } else if (e.key === "End") {
            e.preventDefault();
            goToSlide(sections.length - 1);
        }
    });

    // --- Scroll Tracking (Slide Container & Vertical Window) ---
    function syncDesktopScroll() {
        if (!isSlideMode() || !snapContainer) return;
        const scrollTop = snapContainer.scrollTop;
        updateHeaderScrolled(scrollTop);

        if (isAnimating) return;

        if (!isPanelPinned && hoverPanel?.classList.contains("visible")) {
            closeProjectPanel();
        }

        let closestIndex = 0;
        let smallestDistance = Infinity;
        sections.forEach((section, index) => {
            const dist = Math.abs(section.offsetTop - scrollTop);
            if (dist < smallestDistance) {
                smallestDistance = dist;
                closestIndex = index;
            }
        });

        setActiveSlide(closestIndex);
    }

    function syncMobileScroll() {
        if (isSlideMode()) return;
        updateHeaderScrolled(window.scrollY);

        if (!isPanelPinned && hoverPanel?.classList.contains("visible")) {
            closeProjectPanel();
        }

        if (performance.now() < programmaticMobileLockUntil) return;

        const triggerLine = window.innerHeight * 0.35;
        let activeIdx = 0;
        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 10) {
            activeIdx = sections.length - 1;
        } else {
            sections.forEach((section, index) => {
                const rect = section.getBoundingClientRect();
                if (rect.top <= triggerLine) {
                    activeIdx = index;
                }
            });
        }

        setActiveSlide(activeIdx);
    }

    if (snapContainer) {
        snapContainer.addEventListener("scroll", syncDesktopScroll, { passive: true });
    }
    window.addEventListener("scroll", syncMobileScroll, { passive: true });

    // --- Adaptive Resize, Orientation & Device Input Sync ---
    let lastSlideModeState = isSlideMode();

    function handleEnvironmentChange() {
        const env = refreshEnv();

        if (!env.isPortraitLayout) {
            collapseAllMobileCards();
        }

        if (!isPanelPinned && hoverPanel?.classList.contains("visible")) {
            closeProjectPanel();
        }

        if (env.isSlideLayout !== lastSlideModeState) {
            lastSlideModeState = env.isSlideLayout;
            setMobileMenuOpen(false);
            closeProjectPanel();

            if (animFrameId !== null) {
                cancelAnimationFrame(animFrameId);
                animFrameId = null;
            }
            isAnimating = false;
            if (snapContainer) {
                snapContainer.classList.remove("is-animating");
            }

            const targetSection = sections[currentSectionIndex];
            if (env.isSlideLayout && snapContainer && targetSection) {
                snapContainer.scrollTop = targetSection.offsetTop;
                updateHeaderScrolled(snapContainer.scrollTop);
            } else if (!env.isSlideLayout && targetSection) {
                if (snapContainer) snapContainer.scrollTop = 0;
                const targetTop = targetSection.getBoundingClientRect().top + window.scrollY;
                window.scrollTo({ top: targetTop, behavior: "auto" });
                updateHeaderScrolled(window.scrollY);
            }
            return;
        }

        if (env.isSlideLayout && snapContainer && !isAnimating && sections[currentSectionIndex]) {
            snapContainer.scrollTop = sections[currentSectionIndex].offsetTop;
            updateHeaderScrolled(snapContainer.scrollTop);
        } else if (!env.isSlideLayout) {
            if (window.innerWidth > 768) {
                setMobileMenuOpen(false);
            }
            updateHeaderScrolled(window.scrollY);
        }
    }

    window.addEventListener("resize", handleEnvironmentChange);
    window.addEventListener("orientationchange", handleEnvironmentChange);
    if (finePointerQuery?.addEventListener) {
        finePointerQuery.addEventListener("change", handleEnvironmentChange);
    }
    if (coarsePointerQuery?.addEventListener) {
        coarsePointerQuery.addEventListener("change", handleEnvironmentChange);
    }

    // --- Typing Animation ---
    let typingInitialized = false;
    function initTyping() {
        if (typingInitialized || typeof Typed === "undefined") return;
        const target = document.querySelector(".typing");
        if (!target) return;
        typingInitialized = true;
        target.textContent = "";
        new Typed(".typing", {
            strings: [
                "Automotive Firmware",
                "FreeRTOS Systems",
                "AUTOSAR Architectures",
                "SOME/IP Protocol Stacks",
                "Fast Bootloaders",
                "OTA Update Pipelines",
                "Safety-Critical C Code"
            ],
            typeSpeed: 55,
            backSpeed: 38,
            backDelay: 1500,
            loop: true
        });
    }

    initTyping();
    window.addEventListener("load", initTyping);

    // --- Intersection Observer for Scroll Reveal Animations ---
    const revealElements = document.querySelectorAll(".reveal");

    if ("IntersectionObserver" in window) {
        const revealObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add("active");
                    observer.unobserve(entry.target);
                }
            });
        }, {
            threshold: 0.01,
            rootMargin: "0px 0px -10px 0px"
        });

        revealElements.forEach(element => {
            revealObserver.observe(element);
        });
    } else {
        revealElements.forEach(element => element.classList.add("active"));
    }

    // --- Initial State & Deep-Link Hash Support ---
    const initialHash = window.location.hash ? window.location.hash.slice(1) : "";
    const initialIndex = initialHash ? sections.findIndex(sec => sec.id === initialHash) : -1;
    if (initialIndex >= 0) {
        goToSlide(initialIndex, { immediate: true });
    } else {
        setActiveSlide(0);
    }

    if (isSlideMode() && snapContainer) {
        updateHeaderScrolled(snapContainer.scrollTop);
    } else {
        updateHeaderScrolled(window.scrollY);
    }

    // --- Casual Copy, Context Menu & Save/Source Shortcut Protection ---
    ["contextmenu", "copy", "cut", "dragstart"].forEach(evtName => {
        document.addEventListener(evtName, (e) => {
            if (isEditableTarget(e.target)) return;
            e.preventDefault();
        });
    });

    document.addEventListener("keydown", (e) => {
        if (isEditableTarget(e.target)) return;
        const key = (e.key || "").toLowerCase();
        const hasMod = e.ctrlKey || e.metaKey;

        if (
            e.key === "F12" ||
            (hasMod && ["c", "u", "s", "p", "a"].includes(key)) ||
            (hasMod && e.shiftKey && ["i", "j", "c"].includes(key))
        ) {
            e.preventDefault();
        }
    });
});
