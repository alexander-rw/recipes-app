import { lazy, memo, startTransition, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Grid from "@mui/material/Grid";
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { Place, PlaceType, Region } from "../../types/Place";
import type { MapBounds } from "./PlacesMap";
import { loadedPlaces, loadPlaces } from "./loadPlaces";
import { DAY_NAMES, hoursSummary, isOpenAt, weekHours } from "./openingHours";
import { placeEmoji, PRICE_HINTS, priceLabel, TYPE_COLORS, TYPE_LABELS, typeColor } from "./placeStyle";

// The map library is big, so it's kept apart from the list. The browser downloads it when it has
// nothing better to do, and only runs it once this tab is opened.
const PlacesMap = lazy(() => import(/* webpackPrefetch: true */ "./PlacesMap"));

// Cards are drawn this many at a time as the list is scrolled: all 400 or so at once freezes a phone
// for seconds
const CARDS_AT_A_TIME = 24;

const listUrl = "https://maps.app.goo.gl/fgfBsvrhSPUmbPjD8";

// The filter buttons. Markets, shops and the odd one out share one, as there are only a few of each
type TypeFilter = "all" | "restaurant" | "cafe" | "bakery" | "bar" | "dessert" | "more";
const TYPE_FILTERS: { value: TypeFilter; label: string; types?: PlaceType[] }[] = [
  { value: "all", label: "All" },
  { value: "restaurant", label: "Restaurants", types: ["restaurant"] },
  { value: "cafe", label: "Cafés", types: ["cafe"] },
  { value: "bakery", label: "Bakeries", types: ["bakery"] },
  { value: "bar", label: "Bars", types: ["bar"] },
  { value: "dessert", label: "Sweet treats", types: ["dessert"] },
  { value: "more", label: "Markets & more", types: ["market", "shop", "other"] },
];

const REGIONS: Region[] = ["Central", "North", "East", "South", "West"];
const PRICES = [1, 2, 3, 4];

// "Open now", or open at a chosen day and time
type OpenFilter = "any" | "now" | "at";

const minutesOf = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + (m || 0);
};

type Sort = "newest" | "name" | "nearest" | "cheapest";

// Lower case without accents, so "cafe" finds "Café"
const normalise = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const searchText = (p: Place) =>
  normalise([p.name, p.cuisine, p.type && TYPE_LABELS[p.type], p.area, p.address, p.outcode, p.region, p.note].join(" "));

// Straight-line distance in km
const distanceKm = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
};

const formatDistance = (km: number) => (km < 1 ? `${Math.round(km * 1000 / 50) * 50} m` : `${km.toFixed(1)} km`);

const inBounds = (place: Place, b: MapBounds) =>
  place.lat >= b.south && place.lat <= b.north && place.lng >= b.west && place.lng <= b.east;

const mapsLink = (place: Place) => `https://maps.google.com/?cid=${place.id}`;

interface CardProps {
  place: Place;
  distance?: number;
  now: Date;
  selected: boolean;
  onSelect: (id: string) => void;
}

const PlaceCard = memo(({ place, distance, now, selected, onSelect }: CardProps) => {
  const color = typeColor(place);
  const hours = hoursSummary(place, now);
  return (
    <Card
      variant="outlined"
      id={`place-${place.id}`}
      sx={{
        width: "100%",
        display: "flex",
        flexDirection: "column",
        scrollMarginTop: 16,
        borderColor: selected ? color : "divider",
        boxShadow: selected ? `0 0 0 2px ${color}` : "none",
        transition: "box-shadow 150ms, transform 150ms",
        "&:hover": { transform: "translateY(-2px)", boxShadow: `0 6px 16px ${alpha(color, 0.18)}` },
      }}
    >
      <CardActionArea onClick={() => onSelect(place.id)} sx={{ flexGrow: 1, display: "flex", flexDirection: "column", alignItems: "stretch" }}>
        {/* A band in the colour of the kind of place, with an emoji for its food */}
        <Box
          sx={{
            height: 72,
            px: 2,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            background: `linear-gradient(135deg, ${alpha(color, 0.22)}, ${alpha(color, 0.08)})`,
            borderBottom: `3px solid ${color}`,
          }}
        >
          <Typography component="span" sx={{ fontSize: "2.4rem", lineHeight: 1 }} aria-hidden>
            {placeEmoji(place)}
          </Typography>
          {place.price && (
            <Tooltip title={PRICE_HINTS[place.price]}>
              <Typography
                component="span"
                sx={{ fontWeight: 600, color, bgcolor: "background.paper", borderRadius: 5, px: 1.25, py: 0.25, fontSize: "0.9rem" }}
              >
                {priceLabel(place.price)}
              </Typography>
            </Tooltip>
          )}
        </Box>
        <CardContent sx={{ flexGrow: 1, width: "100%" }}>
          <Typography variant="overline" sx={{ color, fontWeight: 600, lineHeight: 1.6, letterSpacing: "0.06em" }}>
            {[place.type && TYPE_LABELS[place.type], place.cuisine].filter(Boolean).join(" · ")}
          </Typography>
          <Typography variant="h6" fontWeight="fontWeightBold" lineHeight={1.2}>{place.name}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            📍 {[place.area, distance != null && `${formatDistance(distance)} away`].filter(Boolean).join(" · ")}
          </Typography>
          {place.address && (
            <Typography variant="body2" color="text.secondary" sx={{ opacity: 0.8 }}>{place.address}</Typography>
          )}
          {hours && (
            <Tooltip title={<Box component="span" sx={{ whiteSpace: "pre-line" }}>{weekHours(place).join("\n")}</Box>}>
              <Typography variant="body2" sx={{ mt: 0.5, color: hours.startsWith("Open") ? "success.dark" : "text.secondary" }}>
                🕒 {hours}
              </Typography>
            </Tooltip>
          )}
          {place.note && <Typography variant="body2" sx={{ mt: 1 }}>{place.note}</Typography>}
        </CardContent>
      </CardActionArea>
      <Box sx={{ px: 2, pb: 2 }}>
        <Button size="small" variant="outlined" color="secondary" href={mapsLink(place)} target="_blank" rel="noopener">
          Open in Maps
        </Button>
      </Box>
    </Card>
  );
});

export const PlacesView = () => {
  const [places, setPlaces] = useState<Place[] | null>(loadedPlaces);
  const [loadFailed, setLoadFailed] = useState(false);
  const [search, setSearch] = useState("");
  // The list and map catch up in the background, so typing stays smooth
  const query = useDeferredValue(search);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [region, setRegion] = useState<Region | "">("");
  const [prices, setPrices] = useState<number[]>([]);
  const [sort, setSort] = useState<Sort>("newest");
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // "Only places in the map view": the list follows the map as it's moved
  const [inView, setInView] = useState(false);
  const [bounds, setBounds] = useState<MapBounds | null>(null);
  const [openFilter, setOpenFilter] = useState<OpenFilter>("any");
  const [openDay, setOpenDay] = useState(() => new Date().getDay());
  const [openTime, setOpenTime] = useState("19:00");
  // The time now, for "Open now", ticking over each minute
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60 * 1000);
    return () => clearInterval(timer);
  }, []);
  // Only scroll the list when a pin is clicked, not when a card is
  const scrollToCard = useRef(false);

  useEffect(() => {
    loadPlaces()
      .then(setPlaces)
      .catch(() => setLoadFailed(true));
  }, []);

  const changeSort = (next: Sort) => {
    setSort(next);
    setLocationError(null);
    if (next !== "nearest" || here) return;
    if (!navigator.geolocation) {
      setLocationError("This browser can't share your location.");
      setSort("newest");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setHere({ lat: coords.latitude, lng: coords.longitude }),
      () => {
        setLocationError("Couldn't get your location. Allow location access for this site to sort by distance.");
        setSort("newest");
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 5 * 60 * 1000 },
    );
  };

  const indexed = useMemo(() => (places ?? []).map(place => ({ place, text: searchText(place) })), [places]);

  const results = useMemo(() => {
    const words = normalise(query).split(/\s+/).filter(Boolean);
    const types = TYPE_FILTERS.find(f => f.value === typeFilter)?.types;
    const openCheck: ((place: Place) => boolean) | null =
      openFilter === "now" ? place => isOpenAt(place, now.getDay(), now.getHours() * 60 + now.getMinutes()) === true
        : openFilter === "at" ? place => isOpenAt(place, openDay, minutesOf(openTime)) === true
          : null;
    const matching = indexed
      .filter(({ place, text }) =>
        (!types || (place.type != null && types.includes(place.type))) &&
        (!region || place.region === region) &&
        (prices.length === 0 || (place.price != null && prices.includes(place.price))) &&
        (!openCheck || openCheck(place)) &&
        words.every(word => text.includes(word)))
      .map(({ place }) => ({ place, distance: here ? distanceKm(here, place) : undefined }));

    if (sort === "nearest" && here) return matching.sort((a, b) => a.distance! - b.distance!);
    if (sort === "name") return matching.sort((a, b) => a.place.name.localeCompare(b.place.name));
    if (sort === "cheapest") return matching.sort((a, b) => (a.place.price ?? 5) - (b.place.price ?? 5));
    // The list comes newest first
    return matching;
  }, [indexed, query, typeFilter, region, prices, openFilter, openDay, openTime, now, sort, here]);

  // The map shows every place that matches the filters; the list can be narrowed to the ones in view
  const resultPlaces = useMemo(() => results.map(r => r.place), [results]);
  const listed = useMemo(
    () => (inView && bounds ? results.filter(({ place }) => inBounds(place, bounds)) : results),
    [results, inView, bounds],
  );

  // Cuisines to suggest under the search box, most common first
  const topCuisines = useMemo(() => {
    const counts = new Map<string, number>();
    (places ?? []).forEach(p => p.cuisine && counts.set(p.cuisine, (counts.get(p.cuisine) ?? 0) + 1));
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([cuisine]) => cuisine);
  }, [places]);

  // Starting the map holds up the page, so let the first cards appear before it
  const [showMap, setShowMap] = useState(false);
  const hasPlaces = places != null;
  useEffect(() => {
    if (!hasPlaces) return;
    let timer: number | undefined;
    const frame = requestAnimationFrame(() => { timer = window.setTimeout(() => setShowMap(true)); });
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [hasPlaces]);

  const [cardLimit, setCardLimit] = useState(CARDS_AT_A_TIME);
  const listEnd = useRef<HTMLDivElement>(null);
  const hasMoreCards = listed.length > cardLimit;

  // Draw more cards well before the end of the list is scrolled to
  useEffect(() => {
    if (!hasMoreCards || !listEnd.current) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) {
        startTransition(() => setCardLimit(limit => limit + CARDS_AT_A_TIME));
      }
    }, { rootMargin: "1500px" });
    observer.observe(listEnd.current);
    return () => observer.disconnect();
  }, [hasMoreCards, cardLimit]);

  const selectPin = (id: string) => {
    scrollToCard.current = true;
    setSelectedId(id);
    // Its card may be further down than has been drawn yet
    const position = listed.findIndex(({ place }) => place.id === id) + 1;
    startTransition(() => setCardLimit(limit => Math.max(limit, position)));
  };
  const selectCard = useCallback((id: string) => {
    scrollToCard.current = false;
    setSelectedId(id);
  }, []);

  // A pin was clicked: show its card, once it's been drawn
  useEffect(() => {
    if (!selectedId || !scrollToCard.current) return;
    const card = document.getElementById(`place-${selectedId}`);
    if (!card) return;
    scrollToCard.current = false;
    card.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [selectedId, cardLimit]);

  const isFiltered = search !== "" || typeFilter !== "all" || region !== "" || prices.length > 0 || openFilter !== "any";
  const clearFilters = () => {
    setSearch("");
    setTypeFilter("all");
    setRegion("");
    setPrices([]);
    setOpenFilter("any");
  };

  const noHoursCount = places?.filter(p => !p.hours).length ?? 0;

  if (loadFailed) {
    return (
      <Grid item xs={12}>
        <Alert severity="error">Couldn't load the places. Try refreshing the page.</Alert>
      </Grid>
    );
  }
  if (!places) {
    return <Grid item xs={12}><Typography>Loading places…</Typography></Grid>;
  }

  return (
    <Grid container item xs={12} spacing={1}>
      <Grid item xs={12} sx={{ mb: 1 }}>
        <Stack spacing={2}>
          <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems={{ md: "center" }}>
            <TextField
              size="small"
              color="secondary"
              label="Search name, food or area"
              placeholder="e.g. ramen soho"
              value={search}
              onChange={e => setSearch(e.target.value)}
              sx={{ minWidth: { md: 300 } }}
            />
            <TextField
              select
              size="small"
              color="secondary"
              label="Part of London"
              value={region}
              onChange={e => setRegion(e.target.value as Region | "")}
              sx={{ minWidth: { md: 160 } }}
            >
              <MenuItem value="">Anywhere</MenuItem>
              {REGIONS.map(r => <MenuItem value={r} key={r}>{r}</MenuItem>)}
            </TextField>
            <TextField
              select
              size="small"
              color="secondary"
              label="Sort by"
              value={sort}
              onChange={e => changeSort(e.target.value as Sort)}
              sx={{ minWidth: { md: 180 } }}
            >
              <MenuItem value="newest">Newest on the list</MenuItem>
              <MenuItem value="name">Name</MenuItem>
              <MenuItem value="cheapest">Cheapest first</MenuItem>
              <MenuItem value="nearest">Nearest to me</MenuItem>
            </TextField>
            {isFiltered && <Button color="secondary" onClick={clearFilters}>Clear filters</Button>}
          </Stack>
          <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems={{ md: "center" }}>
            <ToggleButtonGroup
              size="small"
              color="secondary"
              exclusive
              value={typeFilter}
              onChange={(_, value: TypeFilter | null) => value && setTypeFilter(value)}
              sx={{ flexWrap: "wrap" }}
            >
              {TYPE_FILTERS.map(f => {
                const dot = f.types && TYPE_COLORS[f.types[0]];
                return (
                  <ToggleButton value={f.value} key={f.value} sx={{ textTransform: "none", px: 1.5, gap: 0.75 }}>
                    {dot && <Box component="span" sx={{ width: 9, height: 9, borderRadius: "50%", bgcolor: dot }} />}
                    {f.label}
                  </ToggleButton>
                );
              })}
            </ToggleButtonGroup>
            {/* Several prices can be picked at once, e.g. £ and ££ */}
            <ToggleButtonGroup
              size="small"
              color="secondary"
              value={prices}
              onChange={(_, value: number[]) => setPrices(value)}
              aria-label="Price"
            >
              {PRICES.map(price => (
                <ToggleButton value={price} key={price} title={PRICE_HINTS[price]} sx={{ px: 1.5, fontWeight: 600, letterSpacing: "0.02em" }}>
                  {priceLabel(price as Place["price"])}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <Stack direction="row" spacing={1}>
              <TextField
                select
                size="small"
                color="secondary"
                label="Open"
                value={openFilter}
                onChange={e => setOpenFilter(e.target.value as OpenFilter)}
                sx={{ minWidth: 130 }}
              >
                <MenuItem value="any">Any time</MenuItem>
                <MenuItem value="now">Open now</MenuItem>
                <MenuItem value="at">Open at…</MenuItem>
              </TextField>
              {openFilter === "at" && (
                <>
                  <TextField
                    select
                    size="small"
                    color="secondary"
                    label="Day"
                    value={openDay}
                    onChange={e => setOpenDay(Number(e.target.value))}
                    sx={{ minWidth: 130 }}
                  >
                    {[1, 2, 3, 4, 5, 6, 0].map(day => (
                      <MenuItem value={day} key={day}>{day === now.getDay() ? `Today (${DAY_NAMES[day]})` : DAY_NAMES[day]}</MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    type="time"
                    size="small"
                    color="secondary"
                    label="Time"
                    value={openTime}
                    onChange={e => e.target.value && setOpenTime(e.target.value)}
                    inputProps={{ step: 900 }}
                    InputLabelProps={{ shrink: true }}
                    sx={{ width: 120 }}
                  />
                </>
              )}
            </Stack>
          </Stack>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ flexWrap: "wrap", rowGap: 1 }}>
            <Typography variant="body2" color="text.secondary">Try:</Typography>
            {topCuisines.map(cuisine => (
              <Button
                key={cuisine}
                size="small"
                color="secondary"
                onClick={() => setSearch(cuisine)}
                sx={{ textTransform: "none", minWidth: 0, px: 1 }}
              >
                {cuisine}
              </Button>
            ))}
          </Stack>
          {locationError && <Alert severity="warning" onClose={() => setLocationError(null)}>{locationError}</Alert>}
        </Stack>
      </Grid>

      <Grid item xs={12}>
        <Typography variant="body2">
          Showing {listed.length} of {places.length} places from{" "}
          <a href={listUrl} target="_blank" rel="noopener noreferrer">our Google Maps list</a>
          {sort === "nearest" && !here && !locationError && " · finding your location…"}
          {openFilter !== "any" && noHoursCount > 0 && ` · ${noHoursCount} places without opening hours on Google are left out`}
        </Typography>
        <FormControlLabel
          control={<Switch size="small" color="secondary" checked={inView} onChange={e => setInView(e.target.checked)} />}
          label={<Typography variant="body2">Only show places in the map view</Typography>}
          sx={{ mt: 0.5 }}
        />
      </Grid>

      {/* The map sits above the list on phones and stays beside it on wider screens */}
      <Grid item xs={12} md={5} lg={4} sx={{ order: { md: 2 } }}>
        <Box sx={{ position: { md: "sticky" }, top: { md: 16 }, height: { xs: 320, md: "calc(100vh - 32px)" } }}>
          <Suspense fallback={null}>
            {showMap && <PlacesMap
              places={resultPlaces}
              selectedId={selectedId}
              here={here}
              onBoundsChange={setBounds}
              onSelect={selectPin}
            />}
          </Suspense>
        </Box>
      </Grid>
      <Grid container item xs={12} md={7} lg={8} spacing={2} alignContent="flex-start" sx={{ order: { md: 1 } }}>
        {listed.length === 0 && (
          <Grid item xs={12}>
            <Typography color="text.secondary" sx={{ py: 4 }}>
              {results.length > 0 ? "Nothing in this part of the map. Zoom out or move the map." : "Nothing matches. Try fewer filters."}
            </Typography>
          </Grid>
        )}
        {listed.slice(0, cardLimit).map(({ place, distance }) => (
          <Grid container item xs={12} sm={6} lg={4} alignItems="stretch" key={place.id}>
            <PlaceCard
              place={place}
              distance={distance}
              now={now}
              selected={place.id === selectedId}
              onSelect={selectCard}
            />
          </Grid>
        ))}
        {hasMoreCards && <Grid item xs={12} ref={listEnd} />}
      </Grid>
    </Grid>
  );
};
