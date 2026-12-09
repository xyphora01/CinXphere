// =========================================================================
// CINXPHERE CATALOG - HERO BANNER & CATEGORY CAROUSELS
// =========================================================================

import { IMAGE_URL } from "./config.js";
import { fetchTMDB } from "./api.js";
import { buildCardHTML, buildSkeletonRowHTML } from "./cards.js";
import { cacheMovies, dom, state, truncateString } from "./state.js";
import { loadDetailScreen } from "./detail.js";
import { triggerStreamInterface } from "./player.js";
import { renderRecentlyWatched } from "./watch-history.js";

function resetFeatured() {
    state.featuredItems = [];
    state.featuredIndex = 0;
    dom.heroSection.classList.remove("hero-changing");
    dom.heroSection.style.backgroundImage = "none";
    document.getElementById("heroTitle").textContent = "CinXphere Catalog";
    document.getElementById("heroOverview").textContent = "";
    for (const id of ["heroPlayBtn", "heroInfoBtn", "heroChangeBtn"]) {
        document.getElementById(id).disabled = true;
    }
}

export function refreshRecentlyWatched() {
    if (state.activeTab === "home") {
        renderRecentlyWatched(dom.mainContentWrapper, (item) =>
            triggerStreamInterface(item.id, item.mediaType, item.season, item.episode, item)
        );
    }
}

export function populateHero(movie) {
    if (!dom.heroSection || !movie) return;

    const backdropUrl = movie.backdrop_path ? `${IMAGE_URL}${movie.backdrop_path}` : "";
    dom.heroSection.style.backgroundImage = backdropUrl ? `url('${backdropUrl}')` : "none";

    const titleNode = document.getElementById("heroTitle");
    const overviewNode = document.getElementById("heroOverview");

    if (titleNode) titleNode.textContent = movie.title || movie.name;
    if (overviewNode) overviewNode.textContent = truncateString(movie.overview, 160);

    const playBtn = document.getElementById("heroPlayBtn");
    const infoBtn = document.getElementById("heroInfoBtn");
    const mediaType = movie.media_type || (movie.title ? "movie" : "tv");

    if (playBtn) {
        playBtn.disabled = false;
        playBtn.lastChild.textContent = mediaType === "tv" ? " Choose episode" : " Watch Now";
        playBtn.onclick = () => {
            loadDetailScreen(movie.id, mediaType, mediaType === "movie" ? "instant" : "smooth");
            if (mediaType === "movie") triggerStreamInterface(movie.id, mediaType);
        };
    }
    if (infoBtn) {
        infoBtn.disabled = false;
        infoBtn.onclick = () => loadDetailScreen(movie.id, mediaType);
    }
    document.getElementById("heroChangeBtn").disabled = state.featuredItems.length < 2;
}

export async function createSectionRow(
    title,
    endpoint,
    fallbackType = "movie",
    queryParams = "",
    requestId = state.currentTabRequestId
) {
    if (requestId !== state.currentTabRequestId) return;
    const section = document.createElement("section");
    section.className = "movie-section";
    section.innerHTML = `
        <h2>${title}</h2>
        <div class="carousel-container">
            <button type="button" class="carousel-btn left-btn" aria-label="Scroll left" style="display: none;"><i class="fa-solid fa-chevron-left"></i></button>
            <div class="movie-row">${'<div class="skeleton skeleton-card"></div>'.repeat(12)}</div>
            <button type="button" class="carousel-btn right-btn" aria-label="Scroll right" style="display: none;"><i class="fa-solid fa-chevron-right"></i></button>
        </div>
    `;
    dom.mainContentWrapper.appendChild(section);
    const rowContainer = section.querySelector(".movie-row");
    const leftBtn = section.querySelector(".left-btn");
    const rightBtn = section.querySelector(".right-btn");

    try {
        const data = await (typeof endpoint === "function" ? endpoint() : fetchTMDB(endpoint, queryParams));
        if (requestId !== state.currentTabRequestId) return;
        const results = (data.results || []).filter((item) => !item.media_type ||
            item.media_type === "movie" || item.media_type === "tv");
        cacheMovies(results, fallbackType);

        rowContainer.innerHTML = "";
        results.forEach((item) => {
            rowContainer.insertAdjacentHTML("beforeend", buildCardHTML(item, item.media_type || fallbackType));
        });

        const updateArrowState = () => {
            leftBtn.style.display = rowContainer.scrollLeft > 20 ? "flex" : "none";
            if (rowContainer.scrollWidth <= rowContainer.clientWidth + 5) {
                rightBtn.style.display = "none";
            } else {
                rightBtn.style.display = "flex";
            }
        };

        requestAnimationFrame(updateArrowState);
        new ResizeObserver(updateArrowState).observe(rowContainer);
        rowContainer.addEventListener("scroll", updateArrowState);

        rightBtn.addEventListener("click", () => {
            const step = Math.max(300, Math.floor(rowContainer.clientWidth * 0.8));
            rowContainer.scrollBy({ left: step, behavior: "smooth" });
            setTimeout(() => {
                if (rowContainer.scrollLeft + rowContainer.clientWidth >= rowContainer.scrollWidth - 15) {
                    const firstCard = rowContainer.firstElementChild;
                    if (firstCard) {
                        rowContainer.appendChild(firstCard);
                        rowContainer.scrollBy({ left: -(firstCard.clientWidth + 15), behavior: "instant" });
                    }
                }
            }, 350);
        });

        leftBtn.addEventListener("click", () => {
            const step = Math.max(300, Math.floor(rowContainer.clientWidth * 0.8));
            rowContainer.scrollBy({ left: -step, behavior: "smooth" });
        });
    } catch (err) {
        rowContainer.innerHTML = `<p style="color: var(--text-muted);">Failed to load catalog assets.</p>`;
    }
}

export async function loadHomeScreen() {
    state.activeTab = "home";
    const requestId = ++state.currentTabRequestId;
    resetFeatured();
    dom.mainContentWrapper.innerHTML = `
        ${buildSkeletonRowHTML("🔥 Popular on CinXphere")}
        ${buildSkeletonRowHTML("🎥 Hindi Blockbusters")}
        ${buildSkeletonRowHTML("🎬 Hollywood Hits")}
        ${buildSkeletonRowHTML("💎 Korean Gems")}
        ${buildSkeletonRowHTML("📺 Web Series")}
        ${buildSkeletonRowHTML("⚡️ South Movies")}
        ${buildSkeletonRowHTML("😂 Comedy Club")}
        ${buildSkeletonRowHTML("🧸 Animated Shows")}
        ${buildSkeletonRowHTML("💕 Romantic Escapes")}
        ${buildSkeletonRowHTML("👻 Horror: Fear Unleashed")}
        ${buildSkeletonRowHTML("🎗️ Famous K-Dramas")}
        ${buildSkeletonRowHTML("🥊 Action Arena")}
        ${buildSkeletonRowHTML("⚔️ Anime")}
        ${buildSkeletonRowHTML("⭐ Top Rated Movies")}
        ${buildSkeletonRowHTML("💥 Blockbuster Hits")}
        ${buildSkeletonRowHTML("🔍 Mystery")}
        ${buildSkeletonRowHTML("🏆 All Time Hits")}
        ${buildSkeletonRowHTML("🎵 Old Golds")}
    `;
    refreshRecentlyWatched();

    try {
        const data = await fetchTMDB("/trending/all/week");
        if (requestId !== state.currentTabRequestId) return;
        const items = (data.results || []).filter((item) => item.media_type === "movie" || item.media_type === "tv");

        cacheMovies(items);

        state.featuredItems = items.filter((item) => item.backdrop_path).slice(0, 12);
        state.featuredIndex =
            state.featuredItems.length > 0 ? Math.floor(Math.random() * state.featuredItems.length) : 0;
        if (state.featuredItems.length > 0) {
            populateHero(state.featuredItems[state.featuredIndex]);
        }

        dom.mainContentWrapper.innerHTML = "";
        createSectionRow("🔥 Popular on CinXphere", "/trending/all/week", "movie", "", requestId);
        createSectionRow("🎥 Hindi Blockbusters", "/discover/movie", "movie", "&with_original_language=hi&with_genres=28&sort_by=revenue.desc", requestId);
        createSectionRow("🎬 Hollywood Hits", "/discover/movie", "movie", "&with_original_language=en&sort_by=popularity.desc&without_genres=16", requestId);
        createSectionRow("💎 Korean Gems", "/discover/movie", "movie", "&with_original_language=ko&sort_by=vote_average.desc&vote_count.gte=200", requestId);
        createSectionRow("📺 Web Series", "/discover/tv", "tv", "&with_type=4|6&sort_by=popularity.desc", requestId);
        createSectionRow("⚡️ South Movies", "/discover/movie", "movie", "&with_original_language=ta|te|kn|ml&sort_by=popularity.desc", requestId);
        createSectionRow("😂 Comedy Club", "/discover/movie", "movie", "&with_genres=35&sort_by=popularity.desc", requestId);
        createSectionRow("🧸 Animated Shows", "/discover/tv", "tv", "&with_genres=16&sort_by=popularity.desc", requestId);
        createSectionRow("💕 Romantic Escapes", "/discover/movie", "movie", "&with_genres=10749&sort_by=popularity.desc", requestId);
        createSectionRow("👻 Horror: Fear Unleashed", "/discover/movie", "movie", "&with_genres=27&sort_by=popularity.desc", requestId);
        createSectionRow("🎗️ Famous K-Dramas", "/discover/tv", "tv", "&with_original_language=ko&sort_by=popularity.desc", requestId);
        createSectionRow("🥊 Action Arena", "/discover/movie", "movie", "&with_genres=28&sort_by=popularity.desc", requestId);
        createSectionRow("⚔️ Anime", "/discover/tv", "tv", "&with_genres=16&with_original_language=ja&sort_by=popularity.desc", requestId);
        createSectionRow("⭐ Top Rated Movies", "/movie/top_rated", "movie", "", requestId);
        createSectionRow("💥 Blockbuster Hits", "/discover/movie", "movie", "&with_genres=28&vote_count.gte=1000&sort_by=revenue.desc", requestId);
        createSectionRow("🔍 Mystery", "/discover/movie", "movie", "&with_genres=9648&sort_by=popularity.desc", requestId);
        createSectionRow("🏆 All Time Hits", "/movie/top_rated", "movie", "&vote_count.gte=5000&sort_by=vote_average.desc", requestId);
        createSectionRow("🎵 Old Golds", "/discover/movie", "movie", "&with_original_language=hi&primary_release_date.lte=1995-12-31&sort_by=popularity.desc&vote_count.gte=30", requestId);
        refreshRecentlyWatched();
    } catch (err) {
        console.error("Home loading error: ", err);
        if (requestId === state.currentTabRequestId) {
            showCatalogError(loadHomeScreen);
            refreshRecentlyWatched();
        }
    }
}

export async function loadMoviesScreen() {
    state.activeTab = "movies";
    const requestId = ++state.currentTabRequestId;
    resetFeatured();
    const popular = fetchTMDB("/movie/popular");
    const movieRows = [
        ["🎯 Suggested Movies", async () => {
            const data = await popular.catch(() => null);
            const movies = data?.results || [];
            const featured = movies.find((movie) => movie.backdrop_path) || movies[0];
            if (featured && requestId === state.currentTabRequestId) {
                const recommendations = await fetchTMDB(`/movie/${featured.id}/recommendations`).catch(() => null);
                if (recommendations?.results?.length) return recommendations;
            }
            if (requestId !== state.currentTabRequestId) return { results: [] };
            return fetchTMDB("/discover/movie", "&sort_by=vote_average.desc&vote_count.gte=500");
        }],
        ["🎬 Popular Movies", () => popular],
        ["🍿 Now Playing", "/movie/now_playing"],
        ["⭐ Top Rated Movies", "/movie/top_rated"]
    ];
    const discoveryRows = [
        ["⚡️ South Blockbusters", "&with_original_language=ta%7Cte%7Ckn%7Cml&sort_by=popularity.desc"],
        ["🎥 Hindi Hits", "&with_original_language=hi&sort_by=popularity.desc"],
        ["🎵 Old Golds", "&primary_release_date.lte=1995-12-31&sort_by=vote_average.desc&vote_count.gte=500"],
        ["👻 Horror Movies", "&with_genres=27&sort_by=popularity.desc"],
        ["🥊 Action Movies", "&with_genres=28&sort_by=popularity.desc"],
        ["💎 Korean Movies", "&with_original_language=ko&sort_by=vote_average.desc&vote_count.gte=200"],
        ["🎬 Hollywood Hits", "&with_original_language=en&sort_by=popularity.desc&without_genres=16"],
        ["😂 Comedy Movies", "&with_genres=35&sort_by=popularity.desc"],
        ["💕 Romance Movies", "&with_genres=10749&sort_by=popularity.desc"],
        ["🧸 Animated Movies", "&with_genres=16&sort_by=popularity.desc"],
        ["🔍 Mystery Movies", "&with_genres=9648&sort_by=popularity.desc"]
    ];

    dom.mainContentWrapper.replaceChildren();
    for (const [title, source] of movieRows) {
        createSectionRow(title, source, "movie", "", requestId);
    }
    for (const [title, query] of discoveryRows) {
        createSectionRow(title, "/discover/movie", "movie", query, requestId);
    }

    try {
        const data = await popular;
        if (requestId !== state.currentTabRequestId) return;
        state.featuredItems = (data.results || []).filter((item) => item.backdrop_path).slice(0, 12);
        state.featuredIndex = 0;
        if (state.featuredItems.length > 0) {
            cacheMovies(state.featuredItems, "movie");
            populateHero(state.featuredItems[state.featuredIndex]);
        }
    } catch (err) {
        console.error("Movies loading error: ", err);
    }
}

export async function loadTVScreen() {
    state.activeTab = "tv";
    const requestId = ++state.currentTabRequestId;
    resetFeatured();
    const popular = fetchTMDB("/tv/popular");
    const tvRows = [
        ["🎥 Hindi Shows", "/discover/tv", "&with_original_language=hi&sort_by=popularity.desc"],
        ["📺 Popular TV Shows", () => popular, ""],
        ["🌟 Top Rated TV Shows", "/tv/top_rated", ""],
        ["📡 On The Air", "/tv/on_the_air", ""]
    ];
    const discoveryRows = [
        ["⚡️ South Indian Series", "&with_original_language=ta%7Cte%7Ckn%7Cml"],
        ["💎 Korean Dramas", "&with_original_language=ko&with_genres=18"],
        ["⚔️ Anime", "&with_original_language=ja&with_genres=16"],
        ["🥊 Action & Adventure", "&with_genres=10759"],
        ["🕵️ Crime Series", "&with_genres=80"],
        ["😂 Comedy Series", "&with_genres=35"],
        ["🚀 Sci-Fi & Fantasy", "&with_genres=10765"],
        ["🔍 Mystery Series", "&with_genres=9648"],
        ["🎞️ Documentary Series", "&with_genres=99"]
    ];

    dom.mainContentWrapper.replaceChildren();
    for (const [title, source, query] of tvRows) {
        createSectionRow(title, source, "tv", query, requestId);
    }
    for (const [title, query] of discoveryRows) {
        createSectionRow(title, "/discover/tv", "tv", `${query}&sort_by=popularity.desc`, requestId);
    }

    try {
        const data = await popular;
        if (requestId !== state.currentTabRequestId) return;
        state.featuredItems = (data.results || []).filter((item) => item.backdrop_path).slice(0, 12);
        state.featuredIndex = 0;
        if (state.featuredItems.length > 0) {
            cacheMovies(state.featuredItems, "tv");
            populateHero(state.featuredItems[state.featuredIndex]);
        }
    } catch (err) {
        console.error("TV loading error: ", err);
    }
}

function showCatalogError(retry) {
    dom.mainContentWrapper.innerHTML = '<section class="movie-section"><p role="status">The catalog could not be loaded.</p><button type="button" class="info">Retry</button></section>';
    dom.mainContentWrapper.querySelector("button").onclick = retry;
}

export function setupChangeFeaturedBtn() {
    const changeBtn = document.getElementById("heroChangeBtn");
    if (!changeBtn) return;

    changeBtn.addEventListener("click", () => {
        if (state.featuredItems.length < 2 || dom.heroSection.classList.contains("hero-changing")) return;

        const featured = state.featuredItems;
        dom.heroSection.classList.add("hero-changing");

        setTimeout(() => {
            if (featured !== state.featuredItems) return;
            state.featuredIndex = (state.featuredIndex + 1) % state.featuredItems.length;
            populateHero(state.featuredItems[state.featuredIndex]);
            dom.heroSection.classList.remove("hero-changing");
        }, 350);
    });
}

