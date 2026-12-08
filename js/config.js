// =========================================================================
// CINXPHERE CONFIG - API ENDPOINTS, PLACEHOLDERS & FIREBASE CONFIG
// =========================================================================

export const API_KEY = "663865dfa7771571f4edddf76b8e370c";
export const BASE_URL = "https://api.tmdb.org/3";
export const IMAGE_URL = "https://image.tmdb.org/t/p/original";
export const THUMB_URL = "https://image.tmdb.org/t/p/w500";

export const POSTER_PLACEHOLDER =
    "data:image/svg+xml;charset=UTF-8," +
    encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="750" viewBox="0 0 500 750"><rect width="500" height="750" fill="#1a1a1a"/><text x="50%" y="50%" fill="#777" font-family="sans-serif" font-size="24" text-anchor="middle" dominant-baseline="middle">Poster Unavailable</text></svg>`
    );

export const STILL_PLACEHOLDER =
    "data:image/svg+xml;charset=UTF-8," +
    encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"><rect width="320" height="180" fill="#1a1a1a"/><text x="50%" y="50%" fill="#777" font-family="sans-serif" font-size="16" text-anchor="middle" dominant-baseline="middle">No Image</text></svg>`
    );

export const firebaseConfig = {
    apiKey: "AIzaSyBBD7mQKRaqjq8QUBY_gyn3VspU52AR7m0",
    authDomain: "cinxphere.firebaseapp.com",
    projectId: "cinxphere",
    storageBucket: "cinxphere.firebasestorage.app",
    messagingSenderId: "498914398474",
    appId: "1:498914398474:web:c668437f7d3330dbf72af3",
    measurementId: "G-WTD1Q2S0CL"
};

