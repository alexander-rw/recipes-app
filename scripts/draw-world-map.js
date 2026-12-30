// Draws the countries for the world map and saves their outlines to src/features/world/worldMap.json,
// as working them out in the browser froze phones for seconds. Only needs running again if the map
// data (world-atlas) or something in this file changes.
//
// Usage: bun world-map

const fs = require("fs");
const path = require("path");
const { geoEqualEarth, geoPath } = require("d3-geo");
const { feature } = require("topojson-client");
const topology = require("world-atlas/countries-50m.json");

const OUT_FILE = path.join(__dirname, "..", "src", "features", "world", "worldMap.json");
const WIDTH = 960;
const HEIGHT = 470;
const ANTARCTICA = "010";
// Countries smaller than this (in px² of the 960px-wide map) also get a dot,
// so places like Singapore and Malta can be seen and clicked
const DOT_AREA_THRESHOLD = 12;
// Tuvalu is too small to be in the map data at all
const MISSING_LOCATIONS = { "798": [179.2, -8.5] };

// Leave out points that would move an outline by less than this many pixels
const DETAIL = 0.2;

const round = (n) => Math.round(n * 10) / 10;

const shapes = feature(topology, topology.objects.countries).features.filter(f => f.id !== ANTARCTICA);
const projection = geoEqualEarth().fitSize([WIDTH, HEIGHT], { type: "FeatureCollection", features: shapes });
const draw = geoPath(projection);

const distanceToLine = ([x, y], [x1, y1], [x2, y2]) => {
  const [dx, dy] = [x2 - x1, y2 - y1];
  const along = dx || dy ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(x - x1 - along * dx, y - y1 - along * dy);
};

// Which of a line's points are needed to draw it (Douglas-Peucker)
const neededIn = (points) => {
  const needed = new Set([0, points.length - 1]);
  const spans = [[0, points.length - 1]];
  while (spans.length > 0) {
    const [first, last] = spans.pop();
    let furthest = 0;
    let distance = DETAIL;
    for (let i = first + 1; i < last; i++) {
      const d = distanceToLine(points[i], points[first], points[last]);
      if (d > distance) [furthest, distance] = [i, d];
    }
    if (furthest) {
      needed.add(furthest);
      spans.push([first, furthest], [furthest, last]);
    }
  }
  return needed;
};

// The data's arcs are the borders, each shared by the countries either side. Choosing the points to
// leave out of each arc, rather than of each country, keeps neighbours meeting exactly.
const pointKey = (points) => points.map(n => Math.round(n * 1000) / 1000).join(","); // As d3 writes them
const { scale: [kx, ky], translate: [tx, ty] } = topology.transform;
const needed = new Set();
const unneeded = new Set();
topology.arcs.forEach(arc => {
  let [x, y] = [0, 0];
  const points = arc.map(([dx, dy]) => projection([(x += dx) * kx + tx, (y += dy) * ky + ty]));
  const keep = neededIn(points);
  points.forEach((point, i) => (keep.has(i) ? needed : unneeded).add(pointKey(point)));
});

// d3 cuts countries that cross the edge of the map, so this thins out what it draws, not what it's given
const outline = (shape) => (drawPlain(shape) ?? "").split("Z").filter(Boolean).map(ring => {
  const points = ring.slice(1).split("L")
    .filter(point => needed.has(point) || !unneeded.has(point))
    .map(point => point.split(",").map(n => round(Number(n))).join(","))
    .filter((point, i, all) => point !== all[i - 1]);
  return { d: `M${points.join("L")}Z`, corners: new Set(points).size };
  // Islands too small to have an inside are left out, unless that's all there is
}).filter(({ corners }, _, rings) => corners > 2 || rings.length === 1).map(({ d }) => d).join("");

// Without the extra points d3 adds to curve long lines, which are never long enough here to need it
const drawPlain = geoPath(geoEqualEarth().scale(projection.scale()).translate(projection.translate()).precision(0));

const drawn = shapes.map(shape => ({ id: shape.id, area: draw.area(shape), centroid: draw.centroid(shape), d: outline(shape) }));

// One dot per tiny country, unless another of its shapes is big enough
const big = new Set(drawn.filter(p => p.area >= DOT_AREA_THRESHOLD).map(p => p.id));
const dots = new Map(drawn.filter(p => p.id != null && !big.has(p.id)).map(p => [p.id, p.centroid]));
Object.entries(MISSING_LOCATIONS).forEach(([id, lonLat]) => dots.set(id, projection(lonLat)));

const map = {
  width: WIDTH,
  height: HEIGHT,
  // Land without an id isn't one of the countries
  shapes: drawn.map(({ id, d }) => ({ id: id ?? null, d })),
  dots: [...dots].map(([id, [x, y]]) => ({ id, x: round(x), y: round(y) })),
};
fs.writeFileSync(OUT_FILE, JSON.stringify(map) + "\n");
console.log(`${map.shapes.length} shapes and ${map.dots.length} dots, ${Math.round(fs.statSync(OUT_FILE).size / 1000)} kB`);
