import { POSTER_PLACEHOLDER, THUMB_URL } from "./config.js";
import { getPlaybackProfile } from "./firebase-auth.js";

const historyPrefix = "cinxphere_recent:";
const memory = new Map();

export function watchHistoryKey() {
    return historyPrefix + getPlaybackProfile();
}

export function playbackId({ id, mediaType, season, episode }) {
    return mediaType === "tv" ? `tv:${id}:${season}:${episode}` : `movie:${id}`;
}

export function readWatchHistory(key = watchHistoryKey()) {
    if (memory.has(key)) return memory.get(key);
    try {
        const saved = JSON.parse(localStorage.getItem(key));
        if (Array.isArray(saved)) return saved.filter((entry) => Number.isInteger(entry?.id) &&
            (entry.mediaType === "movie" || entry.mediaType === "tv") &&
            (entry.mediaType === "movie" || (Number.isInteger(entry.season) && Number.isInteger(entry.episode))));
    } catch {
        // A blocked or malformed store should not interrupt playback.
    }
    return [];
}

function writeWatchHistory(key, items) {
    try {
        localStorage.setItem(key, JSON.stringify(items));
        memory.delete(key);
    } catch {
        memory.set(key, items);
    }
}

export function rememberPlayback(key, entry) {
    const items = readWatchHistory(key);
    const id = playbackId(entry);
    const existing = items.find((item) => playbackId(item) === id);
    writeWatchHistory(key, [{ ...existing, ...entry }, ...items.filter((item) => playbackId(item) !== id)].slice(0, 24));
}

export function formatPlaybackTime(seconds) {
    const total = Math.floor(seconds);
    const minutes = Math.floor(total / 60) % 60;
    const remainder = String(total % 60).padStart(2, "0");
    return total >= 3600
        ? `${Math.floor(total / 3600)}:${String(minutes).padStart(2, "0")}:${remainder}`
        : `${minutes}:${remainder}`;
}

export function renderRecentlyWatched(container, play) {
    let section = container.querySelector("#recently-watched");
    const key = watchHistoryKey();
    const items = readWatchHistory(key);
    if (items.length === 0) {
        section?.remove();
        return;
    }

    if (!section) {
        section = document.createElement("section");
        section.id = "recently-watched";
        section.className = "movie-section";
        section.innerHTML = '<h2>Recently Watched</h2><div class="movie-row recently-watched-row"></div>';
        container.prepend(section);
    }
    const row = section.querySelector(".movie-row");
    const focusedId = row.contains(document.activeElement) ? document.activeElement.dataset.playbackId : null;
    row.replaceChildren(...items.map((item) => {
        const card = document.createElement("div");
        card.className = "movie-card recent-card";
        const button = document.createElement("button");
        button.type = "button";
        button.className = "recent-play";
        button.dataset.playbackId = playbackId(item);
        button.onclick = () => play(item);
        const artwork = document.createElement("div");
        artwork.className = "movie-card-img-wrapper";
        const poster = document.createElement("img");
        poster.src = /^\/[\w.-]+$/.test(item.posterPath) ? THUMB_URL + item.posterPath : POSTER_PLACEHOLDER;
        poster.alt = "";
        poster.loading = "lazy";
        artwork.append(poster);
        const title = document.createElement("h3");
        title.textContent = item.title || "Untitled";
        const caption = document.createElement("p");
        const episode = item.mediaType === "tv" ? `S${item.season} E${item.episode}` : "Movie";
        const position = Number.isFinite(item.position) && item.position > 0
            ? ` · Resume at ${formatPlaybackTime(item.position)}` : "";
        caption.textContent = episode + position;
        const text = document.createElement("div");
        text.className = "movie-card-text";
        text.append(title, caption);
        button.append(artwork, text);

        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "recent-remove";
        remove.textContent = "×";
        remove.setAttribute("aria-label", `Remove ${title.textContent} (${episode}) from Recently Watched`);
        remove.onclick = () => {
            const id = playbackId(item);
            writeWatchHistory(key, readWatchHistory(key).filter((entry) => playbackId(entry) !== id));
            renderRecentlyWatched(container, play);
        };
        card.append(button, remove);
        return card;
    }));
    if (focusedId) {
        [...row.querySelectorAll(".recent-play")].find((button) => button.dataset.playbackId === focusedId)
            ?.focus({ preventScroll: true });
    }
}
