// =========================================================================
// CINXPHERE PLAYER MODAL & STREAM ENGINE
// =========================================================================

import { fetchTMDB } from "./api.js";
import { dom } from "./state.js";
import { logPlaybackEventToFirestore } from "./firebase-auth.js";

function updateFullscreenIcon(isFs) {
    if (!dom.playerFullscreenBtn) return;
    const icon = dom.playerFullscreenBtn.querySelector("i");
    if (!icon) return;
    icon.classList.toggle("fa-expand", !isFs);
    icon.classList.toggle("fa-compress", isFs);
}

function getFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
}

export async function togglePlayerFullscreen() {
    if (!dom.playerModal) return;
    const fsEl = getFullscreenElement();

    if (fsEl) {
        try {
            if (document.exitFullscreen) await document.exitFullscreen();
            else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        } catch (err) {
            console.warn("Exit fullscreen failed:", err);
        }
        dom.playerModal.classList.remove("is-fullscreen");
        updateFullscreenIcon(false);
        return;
    }

    const target = dom.playerFrame || dom.playerModal;
    const requestFs = target.requestFullscreen || target.webkitRequestFullscreen;
    if (requestFs) {
        try {
            await requestFs.call(target);
            updateFullscreenIcon(true);
            return;
        } catch (err) {
            // Fall back to CSS full-viewport mode when native Fullscreen API is blocked (e.g., iOS Safari)
        }
    }

    const isExpanded = dom.playerModal.classList.toggle("is-fullscreen");
    updateFullscreenIcon(isExpanded);
}

export function openPlayerModal(embedUrl, title = "", subtitle = "") {
    dom.playerModalTitle.textContent = title;
    dom.playerModalSub.textContent = subtitle;
    dom.playerFrame.innerHTML = `<iframe src="${embedUrl}" allowfullscreen webkitallowfullscreen mozallowfullscreen scrolling="no" allow="autoplay; fullscreen; encrypted-media; accelerometer; clipboard-write; gyroscope; picture-in-picture"></iframe>`;
    dom.playerModal.classList.add("active");
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
}

export function closePlayerModal() {
    const fsEl = getFullscreenElement();
    if (fsEl) {
        try {
            if (document.exitFullscreen) document.exitFullscreen();
            else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
        } catch (err) {}
    }
    dom.playerModal.classList.remove("active", "is-fullscreen");
    updateFullscreenIcon(false);
    dom.playerFrame.innerHTML = "";
    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
}

export async function triggerTrailerInterface(movieId, mediaType = "movie") {
    try {
        const data = await fetchTMDB(`/${mediaType}/${movieId}/videos`);
        const mainTrailer = (data.results || []).find(
            (v) => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser")
        );

        if (mainTrailer) {
            const title = dom.detailTitle.textContent || "";
            const embedUrl = `https://www.youtube.com/embed/${mainTrailer.key}?autoplay=1`;
            openPlayerModal(embedUrl, title, "Official Trailer");
        } else {
            alert("No promotional previews or trailers found for this title.");
        }
    } catch (err) {
        console.error("Failed obtaining trailer link: ", err);
    }
}

export function triggerStreamInterface(movieId, mediaType = "movie", season = 1, episode = 1) {
    const overrides = JSON.parse(localStorage.getItem("cinxphere_overrides") || "[]");
    const activeProvider = localStorage.getItem("cinxphere_provider") || "nxsha.space";
    const customTemplate = localStorage.getItem("cinxphere_custom_template") || "";

    const match = overrides.find(
        (o) =>
            o.tmdbId === String(movieId) &&
            o.mediaType === mediaType &&
            (mediaType === "movie" || (o.season === String(season) && o.episode === String(episode)))
    );

    let targetEmbedUrl;
    if (match) {
        targetEmbedUrl = match.url;
    } else if (activeProvider === "custom" && customTemplate) {
        targetEmbedUrl = customTemplate
            .replace("{type}", mediaType)
            .replace("{id}", movieId)
            .replace("{season}", season)
            .replace("{episode}", episode);
    } else {
        const domain = activeProvider;
        if (mediaType === "movie") {
            targetEmbedUrl = `https://${domain}/embed/movie/${movieId}`;
        } else {
            targetEmbedUrl = `https://${domain}/embed/tv/${movieId}/${season}/${episode}`;
        }
    }

    const title = dom.detailTitle.textContent || "";
    const subtitle = mediaType === "tv" ? `Season ${season} • Episode ${episode}` : "Full Movie";

    logPlaybackEventToFirestore(movieId, mediaType, title);
    openPlayerModal(targetEmbedUrl, title, subtitle);
}

export function setupPlayerModal() {
    if (dom.playerCloseBtn) {
        dom.playerCloseBtn.addEventListener("click", closePlayerModal);
    }

    if (dom.playerFullscreenBtn) {
        dom.playerFullscreenBtn.addEventListener("click", togglePlayerFullscreen);
    }

    document.addEventListener("fullscreenchange", () => {
        const active = !!getFullscreenElement();
        if (!active) dom.playerModal.classList.remove("is-fullscreen");
        updateFullscreenIcon(active || dom.playerModal.classList.contains("is-fullscreen"));
    });

    document.addEventListener("webkitfullscreenchange", () => {
        const active = !!getFullscreenElement();
        if (!active) dom.playerModal.classList.remove("is-fullscreen");
        updateFullscreenIcon(active || dom.playerModal.classList.contains("is-fullscreen"));
    });

    if (dom.playerModal) {
        dom.playerModal.addEventListener("click", (e) => {
            if (e.target === dom.playerModal) {
                closePlayerModal();
            }
        });
    }

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && dom.playerModal && dom.playerModal.classList.contains("active")) {
            closePlayerModal();
        }
    });
}

