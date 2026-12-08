// =========================================================================
// CINXPHERE PLAYER MODAL & STREAM ENGINE
// =========================================================================

import { fetchTMDB } from "./api.js";
import { dom, state } from "./state.js";
import { logPlaybackEventToFirestore } from "./firebase-auth.js";

let playerOpener;

function updateFullscreenButton(isFs) {
    const label = isFs ? "Exit fullscreen" : "Fullscreen";
    dom.playerFullscreenBtn.title = label;
    dom.playerFullscreenBtn.setAttribute("aria-label", label);
    const icon = dom.playerFullscreenBtn.querySelector("i");
    if (!icon) return;
    icon.classList.toggle("fa-expand", !isFs);
    icon.classList.toggle("fa-compress", isFs);
}

function getFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function isPlayerFullscreen() {
    return getFullscreenElement() === dom.playerModal;
}

async function exitFullscreen() {
    try {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) await exit.call(document);
    } catch (err) {
        console.warn("Exit fullscreen failed:", err);
    }
}

export async function togglePlayerFullscreen() {
    if (isPlayerFullscreen()) {
        await exitFullscreen();
        return;
    }
    if (dom.playerModal.classList.contains("is-fullscreen")) {
        dom.playerModal.classList.remove("is-fullscreen");
        updateFullscreenButton(false);
        return;
    }

    const target = dom.playerModal;
    const requestFs = target.requestFullscreen || target.webkitRequestFullscreen;
    if (requestFs) {
        try {
            await requestFs.call(target);
            return;
        } catch {
            // Mobile browsers can reject fullscreen for elements other than video.
        }
    }

    if (target.classList.contains("active")) {
        target.classList.add("is-fullscreen");
        updateFullscreenButton(true);
    }
}

export function openPlayerModal(embedUrl, title = "", subtitle = "") {
    let url;
    try {
        url = new URL(embedUrl, document.baseURI);
        if (typeof embedUrl !== "string" || !embedUrl.trim() || !["https:", "http:"].includes(url.protocol)) {
            throw new Error("Invalid playback URL");
        }
    } catch {
        alert("This playback link is invalid. Check the stream provider settings.");
        return false;
    }

    if (!dom.playerModal.classList.contains("active")) playerOpener = document.activeElement;
    dom.playerModalTitle.textContent = title;
    dom.playerModalSub.textContent = subtitle;
    const frame = document.createElement("iframe");
    frame.src = url.href;
    frame.title = [title, subtitle].filter(Boolean).join(" — ") || "Video player";
    frame.allowFullscreen = true;
    frame.allow = "autoplay; fullscreen; encrypted-media; accelerometer; clipboard-write; gyroscope; picture-in-picture";
    dom.playerFrame.replaceChildren(frame);
    dom.playerModal.classList.add("active");
    document.documentElement.classList.add("player-open");
    dom.playerCloseBtn.focus({ preventScroll: true });
    return true;
}

export function closePlayerModal() {
    if (getFullscreenElement() && dom.playerModal.contains(getFullscreenElement())) exitFullscreen();
    dom.playerModal.classList.remove("active", "is-fullscreen");
    updateFullscreenButton(false);
    dom.playerFrame.replaceChildren();
    document.documentElement.classList.remove("player-open");
    playerOpener?.focus({ preventScroll: true });
    playerOpener = null;
}

export async function triggerTrailerInterface(movieId, mediaType = "movie") {
    const detailRequest = state.currentDetailRequestId;
    const tabRequest = state.currentTabRequestId;
    const detailsChanged = () => detailRequest !== state.currentDetailRequestId ||
        tabRequest !== state.currentTabRequestId || dom.detailSection.style.display === "none" ||
        dom.playerModal.classList.contains("active");
    try {
        const data = await fetchTMDB(`/${mediaType}/${movieId}/videos`);
        if (detailsChanged()) return;
        const mainTrailer = (data.results || []).find(
            (v) => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser")
        );

        if (mainTrailer) {
            const title = dom.detailTitle.textContent || "";
            const embedUrl = `https://www.youtube.com/embed/${encodeURIComponent(mainTrailer.key)}?autoplay=1&playsinline=1`;
            openPlayerModal(embedUrl, title, "Official Trailer");
        } else {
            alert("No promotional previews or trailers found for this title.");
        }
    } catch (err) {
        console.error("Failed obtaining trailer link: ", err);
        if (!detailsChanged()) alert("The trailer could not be loaded. Please try again.");
    }
}

export function triggerStreamInterface(movieId, mediaType = "movie", season = 1, episode = 1) {
    let overrides = [];
    let activeProvider = "nxsha.space";
    let customTemplate = "";
    try {
        activeProvider = localStorage.getItem("cinxphere_provider") || activeProvider;
        customTemplate = localStorage.getItem("cinxphere_custom_template")?.trim() || "";
        const savedOverrides = JSON.parse(localStorage.getItem("cinxphere_overrides"));
        if (Array.isArray(savedOverrides)) overrides = savedOverrides;
    } catch (err) {
        console.warn("Could not read playback settings:", err);
    }

    const match = overrides.find(
        (o) =>
            o?.tmdbId === String(movieId) &&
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
        const domain = activeProvider === "custom" ? "nxsha.space" : activeProvider;
        if (mediaType === "movie") {
            targetEmbedUrl = `https://${domain}/embed/movie/${movieId}`;
        } else {
            targetEmbedUrl = `https://${domain}/embed/tv/${movieId}/${season}/${episode}`;
        }
    }

    const title = dom.detailTitle.textContent || "";
    const subtitle = mediaType === "tv" ? `Season ${season} • Episode ${episode}` : "Full Movie";

    if (openPlayerModal(targetEmbedUrl, title, subtitle)) {
        logPlaybackEventToFirestore(movieId, mediaType, title);
    }
}

export function setupPlayerModal() {
    if (dom.playerCloseBtn) {
        dom.playerCloseBtn.addEventListener("click", closePlayerModal);
    }

    if (dom.playerFullscreenBtn) {
        dom.playerFullscreenBtn.addEventListener("click", togglePlayerFullscreen);
    }

    const syncFullscreenButton = () => {
        updateFullscreenButton(isPlayerFullscreen() || dom.playerModal.classList.contains("is-fullscreen"));
    };
    document.addEventListener("fullscreenchange", syncFullscreenButton);
    document.addEventListener("webkitfullscreenchange", syncFullscreenButton);

    if (dom.playerModal) {
        dom.playerModal.addEventListener("click", (e) => {
            if (e.target === dom.playerModal) {
                closePlayerModal();
            }
        });
    }

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && dom.playerModal && dom.playerModal.classList.contains("active")) {
            if (!getFullscreenElement()) {
                if (dom.playerModal.classList.contains("is-fullscreen")) togglePlayerFullscreen();
                else closePlayerModal();
            }
        }
    });
}

