/** Limits of an uploaded reel, shared by the admin page and the server (no server import here). */

/** Instagram refuses a reel over 300 MB. */
export const MAX_UPLOAD_BYTES = 300 * 1024 * 1024;
/** Facebook page reels last 3 to 90 seconds; the same file goes to both networks. */
export const MIN_REEL_SECONDS = 3;
export const MAX_REEL_SECONDS = 90;
