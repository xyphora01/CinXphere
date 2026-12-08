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
    const thumbnail = item.poster_path ? `${THUMB_URL}${item.poster_path}` : POSTER_PLACEHOLDER;
    const actualType = item.media_type || mediaType;

    const rawDate = item.release_date || item.first_air_date;
    const formattedDate = escapeHTML(
        rawDate
            ? new Date(rawDate).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric"
              })
            : "N/A"
    );
    const rating = item.vote_average ? item.vote_average.toFixed(1) : "NR";

    return `
        <div class="movie-card" data-id="${item.id}" data-type="${actualType}">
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

