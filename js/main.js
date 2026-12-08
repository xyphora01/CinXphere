// =========================================================================
// CINXPHERE ENTRY POINT - MODULE BOOTSTRAP
// =========================================================================

import { cacheMovies, state } from "./state.js";
import { initAuth } from "./firebase-auth.js";
import { setupPlayerModal } from "./player.js";
import { loadMyListFromLocalStorage } from "./watchlist.js";
import { setupDetailInteractions } from "./detail.js";
import { loadHomeScreen, setupChangeFeaturedBtn } from "./catalog.js";
import { setupPagination, setupSearchUI } from "./search.js";
import { setupLogoEvent, setupMobileMenu, setupNavbarScroll, setupNavMenuEvents } from "./navigation.js";

async function init() {
    cacheMovies(state.myList);

    setupNavbarScroll();
    setupLogoEvent();
    setupNavMenuEvents();
    setupMobileMenu();
    setupSearchUI();
    setupPagination();
    setupChangeFeaturedBtn();
    setupDetailInteractions();
    setupPlayerModal();

    const startAuth = () => initAuth(loadMyListFromLocalStorage);
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", startAuth);
    } else {
        startAuth();
    }

    await loadHomeScreen();
}

init();

