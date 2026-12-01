/**
 * Hazmon artwork present in public/hazmon. HAZMON_DATABASE lists a path for
 * all nine; Oxidrax, Itchling and Pressuron have no file yet. Update this
 * list when a new .jpeg is added.
 */
const AVAILABLE = new Set(["ignivore", "detonyx", "corrolith", "venomask", "pulmonar", "aquabane"]);

export function hazmonArt(id: string, artworkPath?: string): string | null {
  return artworkPath && AVAILABLE.has(id) ? artworkPath : null;
}
