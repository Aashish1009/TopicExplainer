// In production, set VITE_API_URL to your Render backend URL.
// In dev, leave it unset — Vite proxy handles /api calls.
const API_BASE = import.meta.env.VITE_API_URL ?? ''

export default API_BASE
