import { memo, MouseEvent, useEffect, useMemo, useState } from "react";
import { Box, Skeleton, Tooltip } from "@mui/material";
import { CountryProgress } from "../../features/world/worldSlice";
import { flagEmoji } from "../../features/world/countries";
import { loadedWorldMap, loadWorldMap, WorldMapData } from "./loadWorldMap";
import { STATUS_COLORS, STATUS_LABELS, UNCOUNTED_LAND } from "./statusColors";

interface ShapesProps {
  map: WorldMapData;
  byId: Map<string, CountryProgress>;
}

// Apart from the tooltip, so that moving the mouse doesn't redraw every country
const Shapes = memo(({ map, byId }: ShapesProps) => (
  <>
    {map.shapes.map(({ id, d }, i) => {
      const country = id != null ? byId.get(id) : undefined;
      return (
        <path
          key={i}
          className={country && "country"}
          data-country={country?.id}
          d={d}
          fill={country ? STATUS_COLORS[country.status] : UNCOUNTED_LAND}
          stroke="#f8f4f4"
          strokeWidth={0.5}
        />
      );
    })}
    {map.dots.map(({ id, x, y }) => {
      const country = byId.get(id);
      return country && (
        <circle
          key={id}
          className="country"
          data-country={id}
          cx={x}
          cy={y}
          r={3.5}
          fill={STATUS_COLORS[country.status]}
          // A faint outline so not-yet dots still show against the page
          stroke="rgba(107, 43, 6, 0.35)"
          strokeWidth={0.75}
        />
      );
    })}
  </>
));

interface WorldMapProps {
  countries: CountryProgress[];
  onSelect: (country: CountryProgress) => void;
}

export const WorldMap = ({ countries, onSelect }: WorldMapProps) => {
  const [map, setMap] = useState(loadedWorldMap);
  const [pointedAt, setPointedAt] = useState<CountryProgress | null>(null);

  useEffect(() => {
    // The placeholder stays if this fails
    loadWorldMap().then(setMap, () => {});
  }, []);

  const byId = useMemo(() => new Map(countries.map(c => [c.id, c])), [countries]);

  if (map == null) {
    return <Skeleton variant="rectangular" sx={{ borderRadius: 1, width: "100%", height: "auto", aspectRatio: "960 / 470" }} />;
  }

  const countryAt = (event: MouseEvent) =>
    byId.get((event.target as Element).getAttribute("data-country") ?? "") ?? null;

  return (
    // One for the whole map: one for each country took a phone a second to set up
    <Tooltip
      title={pointedAt ? `${flagEmoji(pointedAt.code)} ${pointedAt.name} · ${STATUS_LABELS[pointedAt.status]}` : ""}
      describeChild
      followCursor
    >
      <Box
        component="svg"
        viewBox={`0 0 ${map.width} ${map.height}`}
        role="img"
        aria-label="World map coloured by which countries you've eaten from"
        onMouseOver={(event: MouseEvent) => setPointedAt(countryAt(event))}
        onClick={(event: MouseEvent) => {
          const country = countryAt(event);
          if (country) onSelect(country);
        }}
        sx={{
          width: "100%",
          height: "auto",
          display: "block",
          "& .country": { transition: "opacity 120ms", cursor: "pointer" },
          "& .country:hover": { opacity: 0.75 },
        }}
      >
        <Shapes map={map} byId={byId} />
      </Box>
    </Tooltip>
  );
};
