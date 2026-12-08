// =========================================================================
// CINXPHERE CATALOG - HERO BANNER & CATEGORY CAROUSELS
// =========================================================================

import { IMAGE_URL } from "./config.js";
import { fetchTMDB } from "./api.js";
import { buildCardHTML, buildSkeletonRowHTML } from "./cards.js";
import { cacheMovies, dom, state, truncateString } from "./state.js";
import { loadDetailScreen } from "./detail.js";
import { triggerStreamInterface } from "./player.js";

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
        playBtn.onclick = () => {
            loadDetailScreen(movie.id, mediaType);
            triggerStreamInterface(movie.id, mediaType);
        };
    }
    if (infoBtn) infoBtn.onclick = () => loadDetailScreen(movie.id, mediaType);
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
            <button type="button" class="carousel-btn left-btn" style="display: none;"><i class="fa-solid fa-chevron-left"></i></button>
            <div class="movie-row"></div>
            <button type="button" class="carousel-btn right-btn"><i class="fa-solid fa-chevron-right"></i></button>
        </div>
    `;
    dom.mainContentWrapper.appendChild(section);
    const rowContainer = section.querySelector(".movie-row");
    const leftBtn = section.querySelector(".left-btn");
    const rightBtn = section.querySelector(".right-btn");

    try {
        const data = await fetchTMDB(endpoint, queryParams);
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
    } catch (err) {
        console.error("Home loading error: ", err);
        if (requestId === state.currentTabRequestId) showCatalogError(loadHomeScreen);
    }
}

export async function loadMoviesScreen() {
    state.activeTab = "movies";
    const requestId = ++state.currentTabRequestId;
    dom.mainContentWrapper.innerHTML = `
        ${buildSkeletonRowHTML("🎬 Popular Movies")}
        ${buildSkeletonRowHTML("🍿 Now Playing")}
        ${buildSkeletonRowHTML("⭐ Top Rated Movies")}
    `;

    try {
        const data = await fetchTMDB("/movie/popular");
        if (requestId !== state.currentTabRequestId) return;
        state.featuredItems = (data.results || []).filter((item) => item.backdrop_path).slice(0, 12);
        state.featuredIndex = 0;
        if (state.featuredItems.length > 0) {
            populateHero(state.featuredItems[state.featuredIndex]);
        }
        dom.mainContentWrapper.innerHTML = "";
        createSectionRow("🎬 Popular Movies", "/movie/popular", "movie", "", requestId);
        createSectionRow("🍿 Now Playing", "/movie/now_playing", "movie", "", requestId);
        createSectionRow("⭐ Top Rated Movies", "/movie/top_rated", "movie", "", requestId);
    } catch (err) {
        console.error("Movies loading error: ", err);
        if (requestId === state.currentTabRequestId) showCatalogError(loadMoviesScreen);
    }
}

export async function loadTVScreen() {
    state.activeTab = "tv";
    const requestId = ++state.currentTabRequestId;
    dom.mainContentWrapper.innerHTML = `
        ${buildSkeletonRowHTML("📺 Popular TV Shows")}
        ${buildSkeletonRowHTML("🌟 Top Rated TV Shows")}
        ${buildSkeletonRowHTML("🔥 On The Air")}
    `;

    try {
        const data = await fetchTMDB("/tv/popular");
        if (requestId !== state.currentTabRequestId) return;
        state.featuredItems = (data.results || []).filter((item) => item.backdrop_path).slice(0, 12);
        state.featuredIndex = 0;
        if (state.featuredItems.length > 0) {
            populateHero(state.featuredItems[state.featuredIndex]);
        }
        dom.mainContentWrapper.innerHTML = "";
        createSectionRow("📺 Popular TV Shows", "/tv/popular", "tv", "", requestId);
        createSectionRow("🌟 Top Rated TV Shows", "/tv/top_rated", "tv", "", requestId);
        createSectionRow("🔥 On The Air", "/tv/on_the_air", "tv", "", requestId);
    } catch (err) {
        console.error("TV loading error: ", err);
        if (requestId === state.currentTabRequestId) showCatalogError(loadTVScreen);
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
        if (state.featuredItems.length < 2) return;

        dom.heroSection.classList.add("hero-changing");

        setTimeout(() => {
            state.featuredIndex = (state.featuredIndex + 1) % state.featuredItems.length;
            populateHero(state.featuredItems[state.featuredIndex]);
            dom.heroSection.classList.remove("hero-changing");
        }, 350);
    });
}

