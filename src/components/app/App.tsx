import { lazy, Suspense, useEffect } from "react";
import { CatHeader, preloadCats } from "../catheader/CatHeader";
import { RecipeList } from "../recipes/RecipeList";
import CssBaseline from '@mui/material/CssBaseline';
import Grid from '@mui/material/Grid';
import Container from '@mui/material/Container';
import { Tab, Tabs } from "@mui/material";

import { displayTheme, theme } from "../../styles/mui/theme";
import { ThemeProvider } from "@mui/material/styles";
import { RecipeFilters } from "../filters/RecipeFilters";
import { loadPlaces } from "../places/loadPlaces";
import { loadWorldMap } from "../world/loadWorldMap";
import { loadMealsAsync } from "../../features/world/worldSlice";
import { store } from "../../app/store";
import { RecipeDisplay } from "../display/RecipeDisplay";
import { RecipePage } from "../recipe/RecipePage";
import { NowPlaying, spotifyEnabled } from "../display/NowPlaying";
import { keyboardEnabled, OnScreenKeyboard } from "../display/OnScreenKeyboard";
import { navigate, useRoute, View } from "../../app/route";

import "../../styles/index.css";

const RELOADED_AT = "reloadedAt";

// A tab's code is gone if the site was updated since this page was opened, so get the new version.
// Not twice in a minute, in case the trouble is something a reload doesn't fix.
const reloadOnce = (error: unknown): Promise<never> => {
  if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT)) < 60 * 1000) {
    throw error;
  }
  sessionStorage.setItem(RELOADED_AT, String(Date.now()));
  window.location.reload();
  return new Promise(() => {});
};

// Kept out of the main bundle, as most visits only want the recipes. The kitchen display stays in
// it, so the screen never needs another download after it starts.
const loadWorldView = () => {
  // The map and meals alongside the code rather than after it
  loadWorldMap().catch(() => {});
  store.dispatch(loadMealsAsync());
  return import("../world/WorldView");
};
const loadPlacesView = () => {
  // Alongside the code rather than after it; the tab itself says if this fails
  loadPlaces().catch(() => {});
  return import("../places/PlacesView");
};
const WorldView = lazy(() => loadWorldView().then(m => ({ default: m.WorldView })).catch(reloadOnce));
const PlacesView = lazy(() => loadPlacesView().then(m => ({ default: m.PlacesView })).catch(reloadOnce));

// How long after opening the site to fetch the other tabs, so they're ready when tapped
const PRELOAD_DELAY_MS = 3000;

export const App = () => {
  const route = useRoute();
  const { view, recipeId } = route;

  const isDisplay = view === "display";
  useEffect(() => {
    if (isDisplay) {
      return;
    }
    const timer = window.setTimeout(() => {
      // If this fails, opening the tab tries again
      loadWorldView().catch(() => {});
      loadPlacesView().catch(() => {});
      preloadCats();
    }, PRELOAD_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [isDisplay]);

  const changeView = (next: View) => navigate({ view: next, browsing: false, recipeId: null });

  // Shown over the current view, which stays as it was underneath
  const recipePage = recipeId && <RecipePage recipeId={recipeId} kitchen={view === "display"} />;

  // One player for every page, so it keeps its connection to the speaker while moving between them
  const onSlideshow = view === "display" && !route.browsing && recipeId == null;
  const nowPlaying = spotifyEnabled() && <NowPlaying floating={!onSlideshow} />;
  const keyboard = keyboardEnabled() && <OnScreenKeyboard />;

  if (view === "display") {
    return (
      <ThemeProvider theme={displayTheme}>
        <CssBaseline />
        <RecipeDisplay
          browsing={route.browsing}
          onBrowse={browsing => navigate({ ...route, browsing })}
          covered={recipeId != null}
        />
        {recipePage}
        {nowPlaying}
        {keyboard}
      </ThemeProvider>
    );
  }

  return (
    <>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Container maxWidth="xl">
          <Grid container spacing={{ xs: 3, md: 8 }}>
            <CatHeader view={view} />
            <Grid item xs={12} sx={{ pt: "0 !important" }}>
              <Tabs
                value={view}
                onChange={(_, next: View) => changeView(next)}
                variant="scrollable"
                scrollButtons={false}
                textColor="secondary"
                indicatorColor="secondary"
                // Centred, but on a narrow phone they scroll sideways rather than cut off the first tab
                sx={{
                  "& .MuiTabs-flexContainer": { justifyContent: "safe center" },
                  "& .MuiTab-root": { minWidth: 0, px: { xs: 0.75, sm: 2 }, fontSize: { xs: "0.75rem", sm: "0.875rem" } },
                }}
              >
                <Tab value="recipes" label="Recipes" />
                <Tab value="world" label="Around the world" />
                <Tab value="eat" label="Places to eat" />
              </Tabs>
            </Grid>
            {view === "recipes" && (
              <>
                <RecipeFilters />
                <RecipeList />
              </>
            )}
            <Suspense fallback={null}>
              {view === "world" && <WorldView />}
              {view === "eat" && <PlacesView />}
            </Suspense>
          </Grid>
        </Container>
        {recipePage}
        {nowPlaying}
        {keyboard}
      </ThemeProvider>
    </>
  );
};
