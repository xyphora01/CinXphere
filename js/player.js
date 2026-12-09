// =========================================================================
// CINXPHERE PLAYER MODAL & STREAM ENGINE
// =========================================================================

import { fetchTMDB } from "./api.js";
import { dom, findCachedMovie, state } from "./state.js";
import { logPlaybackEventToFirestore } from "./firebase-auth.js";
import { playbackId, readWatchHistory, rememberPlayback, watchHistoryKey } from "./watch-history.js";

let playerOpener;
let saveActivePlayback;
let pageScroll;
let inertBackground = [];
let playerRequest = 0;
let embedResizeObserver;

function setPlayerExpanded(expanded) {
    dom.playerModal.classList.toggle("player-expanded", expanded);
    dom.playerExpandBtn.setAttribute("aria-expanded", String(expanded));
    dom.playerExpandBtn.textContent = expanded ? "Exit expanded view" : "Expand video";
}

function updatePlayerViewport() {
    if (!pageScroll) return;
    const viewport = window.visualViewport;
    if (viewport && viewport.scale === 1) {
        dom.playerModal.style.setProperty("--player-visible-height", `${viewport.height}px`);
        dom.playerModal.style.setProperty("--player-visible-top", `${viewport.offsetTop}px`);
    } else {
        dom.playerModal.style.removeProperty("--player-visible-height");
        dom.playerModal.style.removeProperty("--player-visible-top");
    }
}

function lockPlayerPage() {
    playerOpener = document.activeElement;
    pageScroll = { left: window.scrollX, top: window.scrollY };
    const root = document.documentElement;
    root.style.setProperty("--player-scroll-top", `${-pageScroll.top}px`);
    root.classList.add("player-open");
    inertBackground = [...document.body.children].filter((element) => element !== dom.playerModal && !element.inert);
    for (const element of inertBackground) element.inert = true;
    updatePlayerViewport();
}

function unlockPlayerPage() {
    for (const element of inertBackground) element.inert = false;
    inertBackground = [];
    const root = document.documentElement;
    root.classList.remove("player-open");
    root.style.removeProperty("--player-scroll-top");
    dom.playerModal.style.removeProperty("--player-visible-height");
    dom.playerModal.style.removeProperty("--player-visible-top");
    if (pageScroll) window.scrollTo({ ...pageScroll, behavior: "instant" });
    pageScroll = null;
    playerOpener?.focus({ preventScroll: true });
    playerOpener = null;
}

function clearPlayerMedia() {
    embedResizeObserver?.disconnect();
    embedResizeObserver = undefined;
    saveActivePlayback?.();
    saveActivePlayback = null;
    const media = dom.playerFrame.firstElementChild;
    dom.playerFrame.replaceChildren();
    if (media?.tagName === "VIDEO") {
        media.pause();
        media.removeAttribute("src");
        media.load();
    }
}

function prepareVideo(url, playback) {
    const video = document.createElement("video");
    video.controls = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.autoplay = true;

    const resumePosition = Number.isFinite(playback.position) ? Math.max(0, playback.position) : 0;
    let lastSaved = resumePosition;
    let ready = false;
    function save(force = false) {
        if (!ready || dom.playerFrame.firstElementChild !== video || !Number.isFinite(video.currentTime)) return;
        if (video.currentTime === 0 && resumePosition > 0 && video.seeking) return;
        const position = video.ended ? 0 : Math.floor(video.currentTime);
        if (position === lastSaved || (!force && Math.abs(position - lastSaved) < 5)) return;
        lastSaved = position;
        rememberPlayback(playback.key, { ...playback.entry, position });
    }

    video.addEventListener("loadedmetadata", () => {
        if (dom.playerFrame.firstElementChild !== video) return;
        if (lastSaved > 0 && (!Number.isFinite(video.duration) || lastSaved < video.duration)) {
            video.currentTime = lastSaved;
        }
        ready = true;
    });
    video.addEventListener("error", () => {
        if (dom.playerFrame.firstElementChild !== video || dom.playerFrame.querySelector(".player-media-error")) return;
        ready = false;
        const error = document.createElement("div");
        error.className = "player-media-error";
        const message = document.createElement("p");
        message.setAttribute("role", "status");
        message.textContent = "This video could not load.";
        const retry = document.createElement("button");
        retry.type = "button";
        retry.textContent = "Retry";
        retry.onclick = () => {
            error.remove();
            video.load();
            video.play().catch(() => {});
        };
        error.append(message, retry);
        dom.playerFrame.append(error);
    });
    video.addEventListener("timeupdate", () => save());
    for (const event of ["pause", "seeked", "ended"]) {
        video.addEventListener(event, () => save(true));
    }
    saveActivePlayback = () => save(true);
    video.src = url.href;
    return video;
}

function getFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
}

async function exitFullscreen() {
    try {
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) await exit.call(document);
    } catch (err) {
        console.warn("Exit fullscreen failed:", err);
    }
}

export function openPlayerModal(embedUrl, title = "", subtitle = "", playback) {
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
    if (location.protocol === "https:" && url.protocol === "http:") {
        alert("This playback link uses HTTP. Use an HTTPS source to play it here.");
        return false;
    }

    playerRequest++;
    if (!dom.playerModal.classList.contains("active")) lockPlayerPage();
    clearPlayerMedia();
    dom.playerModalTitle.textContent = title;
    const isProviderTVEmbed = url.hostname === "nxsha.space" && url.pathname.startsWith("/embed/tv/");
    const useCompactPlayer = playback?.entry.mediaType === "movie" || isProviderTVEmbed;
    dom.playerModal.classList.toggle("player-compact", useCompactPlayer);
    dom.playerModalTitle.hidden = useCompactPlayer;
    dom.playerModalSub.textContent = subtitle;
    dom.playerModalSub.hidden = useCompactPlayer;
    setPlayerExpanded(false);
    dom.playerModal.inert = false;
    dom.playerModal.classList.add("active");
    let media;
    let iframeSource;
    if (playback && /\.(?:mp4|webm|ogv)$/i.test(url.pathname)) {
        media = prepareVideo(url, playback);
        media.setAttribute("aria-label", title || "Video player");
    } else {
        media = document.createElement("iframe");
        media.title = [title, subtitle].filter(Boolean).join(" — ") || "Video player";
        media.allowFullscreen = true;
        media.allow = "autoplay; fullscreen *; encrypted-media; accelerometer; clipboard-write; gyroscope; picture-in-picture";
        if (url.hostname === "nxsha.space" && /^\/embed\/(movie|tv)\//.test(url.pathname)) {
            if (!url.searchParams.has("fullscreen")) {
                url.searchParams.set("fullscreen", "true");
            }
            if (isProviderTVEmbed) {
                url.searchParams.set("color", "#e60a0a");
            }
        }
        if (isProviderTVEmbed || (url.hostname === "nxsha.space" && url.pathname.startsWith("/embed/movie/"))) {
            media.setAttribute("scrolling", "no");
        }
        iframeSource = url.href;
    }
    dom.playerFrame.replaceChildren(media);
    if (iframeSource) {
        if (url.hostname === "nxsha.space" && /^\/embed\/(movie|tv)\//.test(url.pathname)) {
            // Give the embedded document a measured viewport before it initializes on mobile.
            const sizeEmbed = () => {
                const frame = dom.playerFrame;
                media.style.width = `${frame.clientWidth}px`;
                media.style.height = `${frame.clientHeight}px`;
            };
            sizeEmbed();
            embedResizeObserver = new ResizeObserver(sizeEmbed);
            embedResizeObserver.observe(dom.playerFrame);
        }
        media.src = iframeSource;
    }
    if (media.tagName === "VIDEO" && dom.playerExpandBtn.offsetWidth) {
        media.play().catch(() => {});
    }
    dom.playerCloseBtn.focus({ preventScroll: true });
    return true;
}

export function closePlayerModal() {
    if (!dom.playerModal.classList.contains("active")) return;
    playerRequest++;
    const fullscreen = getFullscreenElement();
    if (fullscreen && dom.playerModal.contains(fullscreen)) exitFullscreen();
    setPlayerExpanded(false);
    dom.playerModal.classList.remove("active");
    dom.playerModal.inert = true;
    clearPlayerMedia();
    unlockPlayerPage();
    document.dispatchEvent(new Event("watchhistorychange"));
}

export async function triggerTrailerInterface(movieId, mediaType = "movie") {
    const request = ++playerRequest;
    const detailRequest = state.currentDetailRequestId;
    const tabRequest = state.currentTabRequestId;
    const detailsChanged = () => request !== playerRequest || detailRequest !== state.currentDetailRequestId ||
        tabRequest !== state.currentTabRequestId || dom.detailSection.hidden ||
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

export function triggerStreamInterface(movieId, mediaType = "movie", season = 1, episode = 1, recent) {
    let overrides = [];
    let activeProvider = "nxsha.space";
    let customTemplate = "";
    try {
        activeProvider = localStorage.getItem("cinxphere_provider")?.trim() || activeProvider;
        customTemplate = localStorage.getItem("cinxphere_custom_template")?.trim() || "";
        const savedOverrides = JSON.parse(localStorage.getItem("cinxphere_overrides"));
        if (Array.isArray(savedOverrides)) overrides = savedOverrides;
    } catch (err) {
        console.warn("Could not read playback settings:", err);
    }

    const match = overrides.find(
        (o) =>
            o?.tmdbId != null && String(o.tmdbId) === String(movieId) &&
            o.mediaType === mediaType &&
            (mediaType === "movie" || (String(o.season) === String(season) && String(o.episode) === String(episode)))
    );

    let targetEmbedUrl;
    if (match) {
        targetEmbedUrl = match.url;
    } else if (activeProvider === "custom" && customTemplate) {
        targetEmbedUrl = customTemplate
            .replaceAll("{type}", mediaType)
            .replaceAll("{id}", movieId)
            .replaceAll("{season}", season)
            .replaceAll("{episode}", episode);
    } else {
        const provider = activeProvider === "custom" ? "nxsha.space" : activeProvider;
        const origin = /^https?:\/\//i.test(provider) ? provider : `https://${provider}`;
        const path = mediaType === "movie" ? `/embed/movie/${movieId}` : `/embed/tv/${movieId}/${season}/${episode}`;
        try {
            const url = new URL(path, origin);
            if (mediaType === "movie" && url.hostname === "nxsha.space") {
                url.searchParams.set("color", "#e60a0a");
            }
            targetEmbedUrl = url.href;
        } catch {
            alert("The stream provider address is invalid.");
            return;
        }
    }

    const movie = recent || findCachedMovie(movieId, mediaType);
    const title = movie?.title || movie?.name || dom.detailTitle.textContent || "";
    const subtitle = mediaType === "tv" ? `Season ${season} • Episode ${episode}` : "Full Movie";
    const key = watchHistoryKey();
    const entry = { id: Number(movieId), mediaType, season: Number(season), episode: Number(episode),
        title, posterPath: movie?.poster_path || movie?.posterPath || "" };
    const position = readWatchHistory(key).find((item) => playbackId(item) === playbackId(entry))?.position;

    if (openPlayerModal(targetEmbedUrl, title, subtitle, { key, entry, position })) {
        rememberPlayback(key, entry);
        logPlaybackEventToFirestore(movieId, mediaType, title);
    }
}

export function setupPlayerModal() {
    dom.playerExpandBtn.addEventListener("click", () => {
        if (dom.playerModal.classList.contains("active")) {
            setPlayerExpanded(!dom.playerModal.classList.contains("player-expanded"));
        }
    });
    window.visualViewport?.addEventListener("resize", updatePlayerViewport);
    window.visualViewport?.addEventListener("scroll", updatePlayerViewport);
    window.addEventListener("pageshow", updatePlayerViewport);
    window.addEventListener("pagehide", () => saveActivePlayback?.());
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) saveActivePlayback?.();
    });
    if (dom.playerCloseBtn) {
        dom.playerCloseBtn.addEventListener("click", closePlayerModal);
    }

    if (dom.playerModal) {
        dom.playerModal.addEventListener("click", (e) => {
            if (e.target === dom.playerModal) {
                closePlayerModal();
            }
        });
    }

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && dom.playerModal?.classList.contains("active") && !getFullscreenElement()) {
            if (dom.playerModal.classList.contains("player-expanded")) setPlayerExpanded(false);
            else closePlayerModal();
        }
    });
}

