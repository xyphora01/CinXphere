// =========================================================================
// CINXPHERE ENTRY POINT - MODULE BOOTSTRAP
// =========================================================================

import { initAuth } from "./firebase-auth.js";
import { setupPlayerModal } from "./player.js";
import { setAccountWatchlist } from "./watchlist.js";
import { setupDetailInteractions } from "./detail.js";
import { loadHomeScreen, refreshRecentlyWatched, setupChangeFeaturedBtn } from "./catalog.js";
import { setupPagination, setupSearchUI } from "./search.js";
import { setupLogoEvent, setupMobileMenu, setupNavbarScroll, setupNavMenuEvents } from "./navigation.js";

async function init() {
    setupNavbarScroll();
    setupLogoEvent();
    setupNavMenuEvents();
    setupMobileMenu();
    setupSearchUI();
    setupPagination();
    setupChangeFeaturedBtn();
    setupDetailInteractions();
    setupPlayerModal();
    document.addEventListener("watchhistorychange", refreshRecentlyWatched);

    const startAuth = () => initAuth((items) => {
        setAccountWatchlist(items);
        refreshRecentlyWatched();
    });
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", startAuth);
    } else {
        startAuth();
    }

    await loadHomeScreen();
}

init();

