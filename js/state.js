// =========================================================================
// CINXPHERE STATE, DOM REFERENCES & SHARED UTILITIES
// =========================================================================

let initialMyList = [];
try {
    const savedList = JSON.parse(localStorage.getItem("cinxphere_mylist"));
    if (Array.isArray(savedList)) initialMyList = savedList.filter((item) => item?.id != null);
} catch (e) {
    initialMyList = [];
}

export const state = {
    moviesInMemory: [],
    myList: initialMyList,
    featuredItems: [],
    featuredIndex: 0,
    searchPage: 1,
    currentSearchQuery: "",
    hasMorePages: true,
    activeTab: "home",
    currentTabRequestId: 0,
    currentDetailRequestId: 0
};

export const dom = {
    searchInput: document.getElementById("search"),
    headerNavbar: document.getElementById("navbar"),
    mainContentWrapper: document.getElementById("category-rows"),
    searchSection: document.getElementById("search-section"),
    searchGrid: document.getElementById("search-grid"),
    heroSection: document.getElementById("heroBanner"),
    paginationControls: document.getElementById("pagination-controls"),
    prevPageBtn: document.getElementById("prevPageBtn"),
    nextPageBtn: document.getElementById("nextPageBtn"),
    pageIndicator: document.getElementById("pageIndicator"),

    detailSection: document.getElementById("detail-section"),
    detailBackdrop: document.getElementById("detailBackdrop"),
    detailPoster: document.getElementById("detailPoster"),
    detailTitle: document.getElementById("detailTitle"),
    detailOverview: document.getElementById("detailOverview"),
    detailRating: document.getElementById("detailRating"),
    detailDate: document.getElementById("detailDate"),
    detailStreamBtn: document.getElementById("detailStreamBtn"),
    detailTrailerBtn: document.getElementById("detailTrailerBtn"),
    detailSaveBtn: document.getElementById("detailSaveBtn"),
    detailTVSeasons: document.getElementById("detailTVSeasons"),
    detailSeasonSelector: document.getElementById("detailSeasonSelector"),
    detailEpisodesGrid: document.getElementById("detailEpisodesGrid"),
    detailVideoContainer: document.getElementById("detailVideoContainer"),
    backToBrowseBtn: document.getElementById("backToBrowseBtn"),

    playerModal: document.getElementById("player-modal"),
    playerFrame: document.getElementById("playerFrame"),
    playerCloseBtn: document.getElementById("playerCloseBtn"),
    playerFullscreenBtn: document.getElementById("playerFullscreenBtn"),
    playerModalTitle: document.getElementById("playerModalTitle"),
    playerModalSub: document.getElementById("playerModalSubtitle")
};

export function cacheMovies(movies, defaultType = null) {
    movies.forEach((item) => {
        const itemType = item.media_type || defaultType || (item.title ? "movie" : "tv");
        if (!item.media_type) item.media_type = itemType;
        if (
            !state.moviesInMemory.some(
                (cached) => Number(cached.id) === Number(item.id) && cached.media_type === itemType
            )
        ) {
            state.moviesInMemory.push(item);
        }
    });
}

export function findCachedMovie(movieId, mediaType = "movie") {
    return (
        state.moviesInMemory.find(
            (m) => Number(m.id) === Number(movieId) && (!m.media_type || m.media_type === mediaType)
        ) || state.moviesInMemory.find((m) => Number(m.id) === Number(movieId))
    );
}

export function escapeHTML(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export function truncateString(str, num) {
    if (!str) return "No preview overview is currently available for this title.";
    return str.length > num ? str.slice(0, num) + "..." : str;
}

export function debounce(func, delay = 500) {
    let timeoutId;
    return (...args) => {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => func.apply(null, args), delay);
    };
}

