// =========================================================================
// CINXPHERE SEARCH & PAGINATION
// =========================================================================

import { fetchTMDB } from "./api.js";
import { buildCardHTML, showSkeletonsOnGrid } from "./cards.js";
import { loadHomeScreen, loadMoviesScreen, loadTVScreen } from "./catalog.js";
import { cacheMovies, debounce, dom, state } from "./state.js";
import { viewMyList } from "./watchlist.js";

function updatePaginationControls(totalPages) {
    state.hasMorePages = state.searchPage < totalPages;
    if (totalPages > 1) {
        dom.paginationControls.style.display = "flex";
        dom.pageIndicator.textContent = `Page ${state.searchPage} of ${totalPages}`;
        dom.prevPageBtn.disabled = state.searchPage === 1;
        dom.nextPageBtn.disabled = state.searchPage >= totalPages;
    } else {
        dom.paginationControls.style.display = "none";
    }
}

async function fetchPageResults(page) {
    const requestId = ++state.currentTabRequestId;
    dom.prevPageBtn.disabled = true;
    dom.nextPageBtn.disabled = true;
    showSkeletonsOnGrid();
    window.scrollTo({ top: dom.searchSection.offsetTop - 100, behavior: "smooth" });
    try {
        const data = await fetchTMDB(
            "/search/multi",
            `&query=${encodeURIComponent(state.currentSearchQuery)}&page=${page}`
        );
        if (requestId !== state.currentTabRequestId) return;
        state.searchPage = page;
        const results = (data.results || []).filter(
            (item) => item.media_type === "movie" || item.media_type === "tv"
        );

        cacheMovies(results);
        dom.searchGrid.innerHTML = "";

        if (results.length === 0) {
            dom.searchGrid.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted); font-size: 18px; margin-top: 40px;">No movies or TV shows found matching your query.</p>`;
            updatePaginationControls(1);
            return;
        }

        results.forEach((item) => {
            dom.searchGrid.insertAdjacentHTML("beforeend", buildCardHTML(item, item.media_type));
        });

        updatePaginationControls(data.total_pages);
    } catch (err) {
        console.error("Failed executing page fetch: ", err);
        if (requestId !== state.currentTabRequestId) return;
        dom.searchGrid.innerHTML = '<p role="status">Search results could not be loaded. Try again.</p>';
        dom.prevPageBtn.disabled = state.searchPage <= 1;
        dom.nextPageBtn.disabled = !state.hasMorePages;
    }
}

export const performSearch = async () => {
    const query = dom.searchInput.value.trim();

    if (query === "") {
        state.currentSearchQuery = "";
        dom.searchSection.style.display = "none";
        if (dom.paginationControls) dom.paginationControls.style.display = "none";
        dom.detailSection.style.display = "none";
        dom.detailVideoContainer.innerHTML = "";
        dom.mainContentWrapper.style.display = "block";
        dom.headerNavbar.classList.remove("search-active");
        if (dom.heroSection) dom.heroSection.style.display = "flex";

        if (state.activeTab === "home") loadHomeScreen();
        else if (state.activeTab === "movies") loadMoviesScreen();
        else if (state.activeTab === "tv") loadTVScreen();
        else if (state.activeTab === "mylist") {
            if (dom.heroSection) dom.heroSection.style.display = "none";
            viewMyList();
        }
        return;
    }

    state.currentSearchQuery = query;
    state.searchPage = 1;
    state.hasMorePages = true;
    const requestId = ++state.currentTabRequestId;
    dom.paginationControls.style.display = "none";

    if (dom.heroSection) dom.heroSection.style.display = "none";
    dom.detailSection.style.display = "none";
    dom.mainContentWrapper.style.display = "none";
    dom.searchSection.style.display = "block";
    dom.headerNavbar.classList.add("search-active");

    const heading = document.getElementById("search-heading");
    if (heading) heading.textContent = `Search Results for "${query}"`;

    showSkeletonsOnGrid();

    try {
        const data = await fetchTMDB("/search/multi", `&query=${encodeURIComponent(query)}&page=1`);
        if (requestId !== state.currentTabRequestId) return;
        const results = (data.results || []).filter(
            (item) => item.media_type === "movie" || item.media_type === "tv"
        );

        cacheMovies(results);
        dom.searchGrid.innerHTML = "";

        if (results.length === 0) {
            dom.searchGrid.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted); font-size: 18px; margin-top: 40px;">No movies or TV shows found matching your query.</p>`;
            state.hasMorePages = false;
            updatePaginationControls(1);
            return;
        }

        results.forEach((item) => {
            dom.searchGrid.insertAdjacentHTML("beforeend", buildCardHTML(item, item.media_type));
        });

        if (state.searchPage >= data.total_pages) {
            state.hasMorePages = false;
        }
        updatePaginationControls(data.total_pages);
    } catch (err) {
        console.error("Search API lookup error: ", err);
        if (requestId === state.currentTabRequestId) {
            dom.searchGrid.innerHTML = '<p role="status">Search results could not be loaded. Press Enter to retry.</p>';
        }
    }
};

export function setupPagination() {
    if (dom.prevPageBtn) {
        dom.prevPageBtn.onclick = async () => {
            if (state.searchPage > 1) {
                await fetchPageResults(state.searchPage - 1);
            }
        };
    }
    if (dom.nextPageBtn) {
        dom.nextPageBtn.onclick = async () => {
            if (state.hasMorePages) {
                await fetchPageResults(state.searchPage + 1);
            }
        };
    }
}

export function setupSearchUI() {
    if (!dom.searchInput) return;
    const searchAfterTyping = debounce((value) => {
        if (value === dom.searchInput.value && value.trim() !== state.currentSearchQuery) {
            performSearch();
        }
    }, 500);
    dom.searchInput.addEventListener("input", () => searchAfterTyping(dom.searchInput.value));
    dom.searchInput.addEventListener("focus", () => {
        if (dom.headerNavbar) dom.headerNavbar.classList.add("search-focused");
    });
    dom.searchInput.addEventListener("blur", () => {
        if (dom.headerNavbar) dom.headerNavbar.classList.remove("search-focused");
    });
    dom.searchInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            performSearch();
            dom.searchInput.blur();
        }
    });
}

