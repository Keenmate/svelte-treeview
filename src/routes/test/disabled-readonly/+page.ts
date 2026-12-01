// Reads its setup from the query string (?state=) while rendering — a prerendered static page
// can't know it, so this page is rendered in the browser (adapter-static's fallback page).
export const prerender = false;
