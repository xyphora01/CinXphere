// =========================================================================
// CINXPHERE NAVBAR & MOBILE NAVIGATION EVENTS
// =========================================================================

import { dom, state } from "./state.js";
import { loadHomeScreen, loadMoviesScreen, loadTVScreen } from "./catalog.js";
import { showAuthToast, viewMyList } from "./watchlist.js";
import { isLoggedIn, openAuthModal } from "./firebase-auth.js";

export function setupNavbarScroll() {
    window.addEventListener("scroll", () => {
        if (window.scrollY > 50) {
            dom.headerNavbar.classList.add("scrolled");
        } else {
            dom.headerNavbar.classList.remove("scrolled");
        }
    });
}

export function closeMobileMenu() {
    const navLinks = document.getElementById("navLinks");
    const mobileMenuBtn = document.getElementById("mobileMenuBtn");
    if (navLinks) navLinks.classList.remove("mobile-open");
    if (mobileMenuBtn) {
        mobileMenuBtn.setAttribute("aria-expanded", "false");
        const icon = mobileMenuBtn.querySelector("i");
        if (icon) {
            icon.classList.add("fa-bars");
            icon.classList.remove("fa-xmark");
        }
    }
}

export function setupMobileMenu() {
    const mobileMenuBtn = document.getElementById("mobileMenuBtn");
    const navLinks = document.getElementById("navLinks");
    if (!mobileMenuBtn || !navLinks) return;

    mobileMenuBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const isOpen = navLinks.classList.toggle("mobile-open");
        mobileMenuBtn.setAttribute("aria-expanded", String(isOpen));
        const icon = mobileMenuBtn.querySelector("i");
        if (icon) {
            icon.classList.toggle("fa-bars", !isOpen);
            icon.classList.toggle("fa-xmark", isOpen);
        }
    });

    document.addEventListener("click", (e) => {
        if (
            navLinks.classList.contains("mobile-open") &&
            !navLinks.contains(e.target) &&
            !mobileMenuBtn.contains(e.target)
        ) {
            closeMobileMenu();
        }
    });
}

export function resetActiveNav(activeNode) {
    document.querySelectorAll(".nav-links a").forEach((node) => {
        node.classList.remove("active");
    });
    if (activeNode) activeNode.classList.add("active");
}

export function setupLogoEvent() {
    const logo = document.getElementById("brandLogo");
    if (!logo) return;
    logo.onclick = () => {
        dom.searchInput.value = "";
        state.currentSearchQuery = "";
        dom.searchSection.style.display = "none";
        if (dom.paginationControls) dom.paginationControls.style.display = "none";
        dom.detailSection.style.display = "none";
        dom.detailVideoContainer.innerHTML = "";
        dom.headerNavbar.classList.remove("search-active");
        dom.mainContentWrapper.style.display = "block";
        if (dom.heroSection) dom.heroSection.style.display = "flex";
        closeMobileMenu();
        loadHomeScreen();
        resetActiveNav(document.getElementById("navHome"));
    };
}

export function setupNavMenuEvents() {
    const navHome = document.getElementById("navHome");
    const navMovies = document.getElementById("navMovies");
    const navTV = document.getElementById("navTV");
    const navMyList = document.getElementById("navMyList");

    const clearSearchingState = () => {
        dom.searchInput.value = "";
        state.currentSearchQuery = "";
        dom.searchSection.style.display = "none";
        if (dom.paginationControls) dom.paginationControls.style.display = "none";
        dom.detailSection.style.display = "none";
        dom.detailVideoContainer.innerHTML = "";
        dom.mainContentWrapper.style.display = "block";
        if (dom.heroSection) dom.heroSection.style.display = "flex";
        dom.headerNavbar.classList.remove("search-active");
        closeMobileMenu();
    };

    if (navHome) {
        navHome.onclick = (e) => {
            e.preventDefault();
            clearSearchingState();
            loadHomeScreen();
            resetActiveNav(navHome);
        };
    }

    if (navMovies) {
        navMovies.onclick = (e) => {
            e.preventDefault();
            clearSearchingState();
            loadMoviesScreen();
            resetActiveNav(navMovies);
        };
    }

    if (navTV) {
        navTV.onclick = (e) => {
            e.preventDefault();
            clearSearchingState();
            loadTVScreen();
            resetActiveNav(navTV);
        };
    }

    if (navMyList) {
        navMyList.onclick = (e) => {
            e.preventDefault();
            closeMobileMenu();
            if (!isLoggedIn()) {
                showAuthToast("Login to access your Watchlist");
                openAuthModal("login");
                return;
            }
            dom.searchInput.value = "";
            state.currentSearchQuery = "";
            dom.detailSection.style.display = "none";
            dom.headerNavbar.classList.remove("search-active");
            viewMyList();
            resetActiveNav(navMyList);
        };
    }
}

