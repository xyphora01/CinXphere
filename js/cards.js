// =========================================================================
// CINXPHERE CARDS & SKELETON RENDERING
// =========================================================================

import { POSTER_PLACEHOLDER, THUMB_URL } from "./config.js";
import { dom, escapeHTML } from "./state.js";

export function buildSkeletonRowHTML(title) {
    return `
        <section class="movie-section">
            <h2>${title}</h2>
            <div class="carousel-container">
                <div class="movie-row">
                    ${Array(12).fill(`<div class="skeleton skeleton-card"></div>`).join("")}
                </div>
            </div>
        </section>
    `;
}

export function showSkeletonsOnGrid() {
    dom.searchGrid.innerHTML = Array(24).fill(`<div class="skeleton skeleton-card"></div>`).join("");
}

export function buildCardHTML(item, mediaType = "movie") {
    const title = escapeHTML(item.title || item.name || "Untitled");
    const thumbnail = /^\/[\w.-]+$/.test(item.poster_path) ? `${THUMB_URL}${item.poster_path}` : POSTER_PLACEHOLDER;
    const actualType = (item.media_type || mediaType) === "tv" ? "tv" : "movie";

    const rawDate = item.release_date || item.first_air_date;
    const date = new Date(rawDate || NaN);
    const formattedDate = escapeHTML(
        Number.isFinite(date.getTime())
            ? date.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                  timeZone: "UTC"
              })
            : "N/A"
    );
    const rating = Number.isFinite(item.vote_average) && item.vote_average > 0 ? item.vote_average.toFixed(1) : "NR";

    return `
        <div class="movie-card" data-id="${escapeHTML(item.id)}" data-type="${actualType}">
            <div class="movie-card-img-wrapper">
                <img src="${thumbnail}" alt="${title}" loading="lazy">
                <div class="movie-rating"><i class="fa-solid fa-star"></i> ${rating}</div>
            </div>
            <div class="movie-card-text">
                <h3>${title}</h3>
                <p>${formattedDate}</p>
            </div>
        </div>
    `;
}

