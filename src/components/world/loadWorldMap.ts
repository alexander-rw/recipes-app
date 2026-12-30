export interface WorldMapData {
  width: number;
  height: number;
  shapes: { id: string | null; d: string }[];
  dots: { id: string; x: number; y: number }[];
}

let loaded: WorldMapData | null = null;

// The countries' outlines, drawn beforehand by scripts/draw-world-map.js. They're kept, so they can be
// loaded before the tab is opened.
export const loadWorldMap = async (): Promise<WorldMapData> =>
  (loaded ??= (await import("../../features/world/worldMap.json")).default as WorldMapData);

// The outlines if they've already arrived, to show them without a placeholder first
export const loadedWorldMap = () => loaded;
