// =========================================================================
// CINXPHERE WATCHLIST & AUTH TOAST
// =========================================================================

import { buildCardHTML } from "./cards.js";
import { cacheMovies, dom, state } from "./state.js";
import { isLoggedIn, openAuthModal, syncWatchlistToFirestore } from "./firebase-auth.js";

let savedWatchlist = [];
let watchlistSession = 0;
let watchlistEdit = 0;

export function showAuthToast(message) {
    const existing = document.getElementById("authToast");
    if (existing) existing.remove();

    const toast = document.createElement("div");
    toast.id = "authToast";
    toast.setAttribute("role", "status");
    toast.textContent = message;
    toast.style.cssText = `
        position: fixed;
        bottom: 32px;
        left: 50%;
        transform: translateX(-50%) translateY(20px);
        background: linear-gradient(135deg, rgba(229,9,20,0.95), rgba(150,5,12,0.95));
        color: #fff;
        padding: 14px 26px;
        border-radius: 50px;
        font-size: 14px;
        font-weight: 600;
        font-family: 'Poppins', sans-serif;
        display: flex;
        align-items: center;
        gap: 10px;
        box-shadow: 0 10px 40px rgba(229,9,20,0.45);
        z-index: 9999;
        opacity: 0;
        transition: opacity 0.3s ease, transform 0.3s ease;
        backdrop-filter: blur(10px);
        border: 1px solid rgba(255,255,255,0.15);
        pointer-events: none;
    `;
    document.body.appendChild(toast);

    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            toast.style.opacity = "1";
            toast.style.transform = "translateX(-50%) translateY(0)";
        });
    });

    setTimeout(() => {
        toast.style.opacity = "0";
        toast.style.transform = "translateX(-50%) translateY(10px)";
        setTimeout(() => toast.remove(), 350);
    }, 3000);
}

export function isBookmarked(movieId, mediaType = null) {
    return state.myList.some(
        (item) =>
            Number(item.id) === Number(movieId) &&
            (!mediaType || !item.media_type || item.media_type === mediaType)
    );
}

export function updateBookmarkButtonUI(btn, movieId, mediaType) {
    if (isBookmarked(movieId, mediaType)) {
        btn.innerHTML = `✔️ In My Watchlist`;
        btn.style.background = "#2e7d32";
    } else {
        btn.innerHTML = `❤️ My Watchlist`;
        btn.style.background = "rgba(255, 255, 255, 0.1)";
    }
}

export function viewMyList() {
    state.currentTabRequestId++;
    state.currentSearchQuery = "";
    dom.searchInput.value = "";
    dom.headerNavbar.classList.remove("search-active");
    dom.detailSection.style.display = "none";
    state.activeTab = "mylist";
    state.hasMorePages = false;
    if (dom.paginationControls) dom.paginationControls.style.display = "none";
    if (dom.heroSection) dom.heroSection.style.display = "none";
    dom.mainContentWrapper.style.display = "none";
    dom.searchSection.style.display = "block";

    const heading = document.getElementById("search-heading");
    if (heading) heading.textContent = "My Watchlist";

    dom.searchGrid.innerHTML = "";
    cacheMovies(state.myList);
    if (state.myList.length === 0) {
        dom.searchGrid.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted); font-size: 18px; margin-top: 40px;">Your Watchlist is empty. Browse titles and click ❤️ to save them!</p>`;
        return;
    }

    state.myList.forEach((item) => {
        dom.searchGrid.insertAdjacentHTML("beforeend", buildCardHTML(item, item.media_type));
    });
}

export function toggleBookmark(movie, mediaType = "movie") {
    if (!isLoggedIn()) {
        showAuthToast("Login to save titles to your Watchlist");
        openAuthModal("login");
        return;
    }

    const index = state.myList.findIndex(
        (item) =>
            Number(item.id) === Number(movie.id) &&
            (!item.media_type || item.media_type === (movie.media_type || mediaType))
    );
    if (index === -1) {
        movie.media_type = movie.media_type || mediaType;
        state.myList.push(movie);
    } else {
        state.myList.splice(index, 1);
    }
    const session = watchlistSession;
    const edit = ++watchlistEdit;
    const snapshot = state.myList.slice();
    syncWatchlistToFirestore(snapshot).then(() => {
        if (session === watchlistSession) savedWatchlist = snapshot;
    }).catch((error) => {
        console.error("Could not save the watchlist:", error);
        if (session !== watchlistSession || edit !== watchlistEdit || !isLoggedIn()) return;
        state.myList = savedWatchlist.slice();
        refreshWatchlistUI();
        showAuthToast("Watchlist changes could not be saved. Please try again.");
    });

    refreshWatchlistUI();
}

function refreshWatchlistUI() {
    const modalSaveBtn = document.getElementById("detailSaveBtn");
    if (modalSaveBtn && dom.detailSection.style.display === "block") {
        updateBookmarkButtonUI(modalSaveBtn, modalSaveBtn.dataset.id, modalSaveBtn.dataset.type);
    }

    document.querySelectorAll(".fav-btn[data-id]").forEach((btn) => {
        btn.textContent = isBookmarked(btn.dataset.id, btn.dataset.type || "movie") ? "✔️" : "❤";
    });

    if (state.activeTab === "mylist" && !state.currentSearchQuery && dom.detailSection.style.display !== "block") {
        viewMyList();
    }
}

export function setAccountWatchlist(items) {
    watchlistSession++;
    savedWatchlist = items.filter((item) => item?.id != null);
    state.myList = savedWatchlist.slice();
    cacheMovies(state.myList);
    refreshWatchlistUI();
}

