// =========================================================================
// CINXPHERE API - TMDB FETCH HELPERS
// =========================================================================

import { API_KEY, BASE_URL } from "./config.js";

export async function fetchTMDB(endpoint, queryParams = "") {
    const separator = queryParams.startsWith("&") ? queryParams : queryParams ? `&${queryParams}` : "";
    const response = await fetch(`${BASE_URL}${endpoint}?api_key=${API_KEY}${separator}`);
    if (!response.ok) throw new Error(`TMDB request failed (${response.status})`);
    return response.json();
}

