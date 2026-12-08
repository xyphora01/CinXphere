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
            return results;
        }

        results.forEach((item) => {
            dom.searchGrid.insertAdjacentHTML("beforeend", buildCardHTML(item, item.media_type));
        });

        if (state.searchPage >= data.total_pages) {
            state.hasMorePages = false;
        }
        updatePaginationControls(data.total_pages);
        return results;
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
    const input = dom.searchInput;
    const list = document.getElementById("search-suggestions");
    if (!input || !list) return;
    const panel = list.parentElement;
    let requestId = 0;
    let selected = -1;
    let titles = [];
    let defaultSuggestionsRequest;
    let matchingTitles = [];
    let matchingQuery;

    function render(items) {
        const uniqueTitles = new Map();
        for (const item of items) {
            const title = item.title || item.name;
            if (title && (item.media_type === "movie" || item.media_type === "tv")) {
                uniqueTitles.set(title.toLowerCase(), title);
            }
            if (uniqueTitles.size === 5) break;
        }
        titles = [...uniqueTitles.values()];
        selected = -1;
        input.removeAttribute("aria-activedescendant");
        list.replaceChildren(...titles.map((title, index) => {
            const option = document.createElement("li");
            option.id = `search-suggestion-${index}`;
            option.setAttribute("role", "option");
            option.setAttribute("aria-selected", "false");
            const icon = document.createElement("i");
            icon.className = "fa-solid fa-wand-magic-sparkles";
            icon.setAttribute("aria-hidden", "true");
            const label = document.createElement("span");
            label.textContent = title;
            option.append(icon, label);
            option.addEventListener("click", () => submit(title));
            return option;
        }));
        panel.hidden = !titles.length;
        input.setAttribute("aria-expanded", String(!panel.hidden));
    }

    function dismiss() {
        requestId++;
        render([]);
    }

    function submit(value) {
        input.value = value;
        dismiss();
        input.blur();
        performSearch();
    }

    function showDefaultSuggestions(id) {
        if (state.featuredItems.length) {
            render(state.featuredItems);
        }

        defaultSuggestionsRequest ||= Promise.allSettled([
            state.featuredItems.length
                ? Promise.resolve(state.featuredItems)
                : fetchTMDB("/trending/all/week").then((data) => (data.results || []).filter(
                    (item) => item.media_type === "movie" || item.media_type === "tv"
                )),
            fetchTMDB("/discover/movie", "&with_original_language=hi&sort_by=popularity.desc")
                .then((data) => (data.results || []).map((movie) => ({ ...movie, media_type: "movie" }))),
            fetchTMDB("/discover/movie", "&with_original_language=ta%7Cte%7Ckn%7Cml&sort_by=popularity.desc")
                .then((data) => (data.results || []).map((movie) => ({ ...movie, media_type: "movie" })))
        ]).then((feeds) => {
            if (feeds.some((feed) => feed.status === "rejected")) defaultSuggestionsRequest = undefined;
            const [trending, hindi, south] = feeds.map((feed) => feed.value || []);
            return [trending[0], hindi[0], south[0], trending[1], south[1], ...trending, ...hindi, ...south]
                .filter(Boolean);
        });
        defaultSuggestionsRequest.then((items) => {
            if (id === requestId && document.activeElement === input && selected === -1) render(items);
        });
    }

    const searchAfterTyping = debounce(async (query, id) => {
        if (id !== requestId || query !== input.value.trim()) return;
        if (!query && !state.currentSearchQuery) return;
        const results = await performSearch();
        if (query && results && id === requestId && query === input.value.trim()) {
            matchingQuery = query;
            matchingTitles = results;
            if (document.activeElement === input) render(results);
        }
    }, 300);

    function refreshSuggestions() {
        const query = input.value.trim();
        const id = ++requestId;
        if (query) {
            const normalized = query.toLowerCase();
            render(query === matchingQuery ? matchingTitles : state.moviesInMemory.filter(
                (item) => (item.title || item.name || "").toLowerCase().includes(normalized)
            ));
        } else {
            render([]);
            showDefaultSuggestions(id);
        }
        return id;
    }

    input.addEventListener("input", (event) => {
        if (!event.isComposing) searchAfterTyping(input.value.trim(), refreshSuggestions());
    });
    input.addEventListener("focus", () => {
        dom.headerNavbar.classList.add("search-focused");
        const id = refreshSuggestions();
        const query = input.value.trim();
        if (query && query !== matchingQuery) searchAfterTyping(query, id);
    });
    input.addEventListener("blur", () => {
        dom.headerNavbar.classList.remove("search-focused");
        dismiss();
    });
    panel.addEventListener("mousedown", (event) => {
        if (event.target.closest('[role="option"]')) event.preventDefault();
    });
    document.addEventListener("pointerdown", (event) => {
        if (!panel.hidden && event.target !== input && !panel.contains(event.target)) dismiss();
    });
    input.addEventListener("keydown", (e) => {
        if (e.isComposing) return;
        if (e.key === "Enter") {
            e.preventDefault();
            submit(titles[selected] ?? input.value);
        } else if (e.key === "Escape") {
            if (!panel.hidden) e.preventDefault();
            dismiss();
        } else if (titles.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            list.children[selected]?.setAttribute("aria-selected", "false");
            const direction = e.key === "ArrowDown" ? 1 : -1;
            selected = selected === -1 && direction === -1 ? titles.length - 1 :
                (selected + direction + titles.length) % titles.length;
            const option = list.children[selected];
            option.setAttribute("aria-selected", "true");
            input.setAttribute("aria-activedescendant", option.id);
            option.scrollIntoView({ block: "nearest" });
        }
    });
}

