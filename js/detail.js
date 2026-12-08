// =========================================================================
// CINXPHERE DETAIL PAGE (MOVIE & TV SEASONS/EPISODES)
// =========================================================================

import { IMAGE_URL, POSTER_PLACEHOLDER, STILL_PLACEHOLDER, THUMB_URL } from "./config.js";
import { fetchTMDB } from "./api.js";
import { dom, escapeHTML, findCachedMovie, state, truncateString } from "./state.js";
import { triggerStreamInterface, triggerTrailerInterface } from "./player.js";
import { toggleBookmark, updateBookmarkButtonUI, viewMyList } from "./watchlist.js";

let episodeRequestId = 0;

async function fetchTVEpisodes(tvId, seasonNumber, detailReqId = state.currentDetailRequestId) {
    const requestId = ++episodeRequestId;
    const requestIsCurrent = () => detailReqId === state.currentDetailRequestId && requestId === episodeRequestId;
    dom.detailStreamBtn.disabled = true;
    dom.detailStreamBtn.onclick = null;
    dom.detailEpisodesGrid.innerHTML = "<div class='spinner'></div>";
    try {
        const data = await fetchTMDB(`/tv/${tvId}/season/${seasonNumber}`);
        if (!requestIsCurrent()) return;

        dom.detailEpisodesGrid.innerHTML = "";
        if (data.episodes && data.episodes.length > 0) {
            dom.detailStreamBtn.onclick = () =>
                triggerStreamInterface(tvId, "tv", seasonNumber, data.episodes[0].episode_number);
            dom.detailStreamBtn.disabled = false;
            data.episodes.forEach((ep) => {
                const img = ep.still_path ? `${THUMB_URL}${ep.still_path}` : STILL_PLACEHOLDER;
                const epName = escapeHTML(ep.name || `Episode ${ep.episode_number}`);
                const epOverview = escapeHTML(truncateString(ep.overview, 100));
                const epEl = document.createElement("div");
                epEl.className = "episode-item";
                epEl.innerHTML = `
                    <img src="${img}" class="episode-img" alt="${epName}" loading="lazy">
                    <div class="episode-details">
                        <h4>${ep.episode_number}. ${epName}</h4>
                        <p>${epOverview}</p>
                    </div>
                `;
                epEl.onclick = () => {
                    triggerStreamInterface(tvId, "tv", seasonNumber, ep.episode_number);
                };
                dom.detailEpisodesGrid.appendChild(epEl);
            });
        } else {
            dom.detailEpisodesGrid.innerHTML = "<p>No episodes found.</p>";
        }
    } catch (err) {
        console.error(err);
        if (requestIsCurrent()) {
            dom.detailEpisodesGrid.innerHTML = "<p>Failed to load episodes.</p>";
        }
    }
}

async function fetchTVSeasons(tvId, detailReqId = state.currentDetailRequestId) {
    dom.detailSeasonSelector.innerHTML = "";
    dom.detailSeasonSelector.onchange = null;
    dom.detailEpisodesGrid.innerHTML = "";
    try {
        const data = await fetchTMDB(`/tv/${tvId}`);
        if (detailReqId !== state.currentDetailRequestId) return;

        if (data.seasons && data.seasons.length > 0) {
            data.seasons.forEach((season) => {
                if (season.season_number > 0 && season.episode_count > 0) {
                    const option = document.createElement("option");
                    option.value = season.season_number;
                    option.textContent = season.name;
                    dom.detailSeasonSelector.appendChild(option);
                }
            });

            if (dom.detailSeasonSelector.options.length > 0) {
                fetchTVEpisodes(tvId, dom.detailSeasonSelector.value, detailReqId);
                dom.detailSeasonSelector.onchange = () => {
                    fetchTVEpisodes(tvId, dom.detailSeasonSelector.value, detailReqId);
                };
            } else {
                dom.detailEpisodesGrid.innerHTML = "<p>No seasons available.</p>";
            }
        } else {
            dom.detailEpisodesGrid.innerHTML = "<p>No seasons available.</p>";
        }
    } catch (err) {
        console.error(err);
        if (detailReqId === state.currentDetailRequestId) {
            dom.detailEpisodesGrid.innerHTML = "<p>Failed to load seasons.</p>";
        }
    }
}

export function loadDetailScreen(movieId, mediaType = "movie", scrollBehavior = "smooth") {
    const movie = findCachedMovie(movieId, mediaType);
    if (!movie) return;

    const detailReqId = ++state.currentDetailRequestId;

    if (dom.heroSection) dom.heroSection.style.display = "none";
    dom.mainContentWrapper.style.display = "none";
    dom.searchSection.style.display = "none";
    dom.detailSection.style.display = "block";
    dom.detailVideoContainer.style.display = "none";
    dom.detailVideoContainer.innerHTML = "";
    window.scrollTo({ top: 0, behavior: scrollBehavior });

    const backdropUrl = movie.backdrop_path ? `${IMAGE_URL}${movie.backdrop_path}` : "";
    dom.detailBackdrop.style.backgroundImage = backdropUrl ? `url('${backdropUrl}')` : "none";
    dom.detailPoster.src = movie.poster_path ? `${THUMB_URL}${movie.poster_path}` : POSTER_PLACEHOLDER;

    dom.detailTitle.textContent = movie.title || movie.name;
    dom.detailOverview.textContent = movie.overview || "No review summary is currently declared.";
    dom.detailRating.textContent = movie.vote_average ? `${movie.vote_average.toFixed(1)}/10` : "N/A";

    const rawDate = movie.release_date || movie.first_air_date;
    dom.detailDate.textContent = rawDate ? rawDate.split("-")[0] : "N/A";

    dom.detailTrailerBtn.onclick = () => triggerTrailerInterface(movie.id, mediaType);
    dom.detailStreamBtn.disabled = mediaType === "tv";
    dom.detailStreamBtn.onclick = mediaType === "movie" ? () => triggerStreamInterface(movie.id, mediaType) : null;

    dom.detailSaveBtn.dataset.id = movie.id;
    dom.detailSaveBtn.dataset.type = mediaType;
    updateBookmarkButtonUI(dom.detailSaveBtn, movie.id, mediaType);
    dom.detailSaveBtn.onclick = () => toggleBookmark(movie, mediaType);

    if (mediaType === "tv") {
        dom.detailTVSeasons.style.display = "block";
        fetchTVSeasons(movie.id, detailReqId);
    } else {
        dom.detailTVSeasons.style.display = "none";
    }
}

export function setupDetailInteractions() {
    if (dom.backToBrowseBtn) {
        dom.backToBrowseBtn.onclick = () => {
            state.currentDetailRequestId++;
            dom.detailSection.style.display = "none";
            dom.detailVideoContainer.innerHTML = "";

            if (state.currentSearchQuery !== "") {
                dom.searchSection.style.display = "block";
            } else if (state.activeTab === "mylist") {
                viewMyList();
            } else {
                dom.mainContentWrapper.style.display = "block";
                if (dom.heroSection) {
                    dom.heroSection.style.display = "flex";
                }
            }
        };
    }

    document.addEventListener("click", (e) => {
        const bookmarkBtn = e.target.closest(".fav-btn");
        if (bookmarkBtn) {
            e.stopPropagation();
            const id = parseInt(bookmarkBtn.getAttribute("data-id"), 10);
            const mediaType = bookmarkBtn.getAttribute("data-type") || "movie";
            const movie = findCachedMovie(id, mediaType);
            if (movie) {
                toggleBookmark(movie, mediaType);
            }
            return;
        }

        const card = e.target.closest(".movie-card");
        if (!card || card.classList.contains("recent-card")) return;

        const movieId = card.getAttribute("data-id");
        const mediaType = card.getAttribute("data-type") || "movie";
        loadDetailScreen(movieId, mediaType);
    });
}

