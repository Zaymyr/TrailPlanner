import { MAX_REEL_SECONDS, MAX_UPLOAD_BYTES, MIN_REEL_SECONDS } from "../../../lib/social-video-limits";

/** Why a chosen file cannot be a reel on both networks, or null. `seconds` is null when unreadable. */
export const describeVideoProblem = ({ type, size, seconds }: { type: string; size: number; seconds: number | null }) => {
  if (type !== "video/mp4") return "Choisis un fichier MP4.";
  if (size > MAX_UPLOAD_BYTES) return "La vidéo dépasse 300 Mo.";
  if (seconds !== null && (seconds < MIN_REEL_SECONDS || seconds > MAX_REEL_SECONDS)) {
    return `La vidéo doit durer entre ${MIN_REEL_SECONDS} et ${MAX_REEL_SECONDS} secondes (${Math.round(seconds)} s).`;
  }
  return null;
};

/** "reel-3-marcher_v2.mp4" → "reel 3 marcher v2". */
export const titleFromFileName = (name: string) => name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim().slice(0, 200);
