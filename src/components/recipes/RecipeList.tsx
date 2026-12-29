import { startTransition, useDeferredValue, useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import {
  loadRecipesAsync,
  RecipeSort,
  selectRecipeLoading,
  selectFilters,
  selectRecipes,
  selectSortBy,
  selectSortedRecipes,
  setSearch,
  setSortBy,
} from "../../features/recipes/recipeSlice";

import Grid from '@mui/material/Grid';
import { MenuItem, Stack, TextField, Typography } from '@mui/material';
import { SingleRecipe } from './SingleRecipe';
import { RandomRecipe } from '../randomRecipe/RandomRecipe';

const SORT_OPTIONS: { value: RecipeSort; label: string }[] = [
  { value: "nameAsc", label: "Name (A–Z)" },
  { value: "nameDesc", label: "Name (Z–A)" },
  { value: "timeAsc", label: "Cook time (shortest)" },
  { value: "timeDesc", label: "Cook time (longest)" },
];

// Enough cards to fill any screen, drawn first so they don't wait for the rest
const FIRST_CARDS = 16;
// Photos loaded straight away; the others load as they're scrolled to
const EAGER_PHOTOS = 4;

export const RecipeList = () => {
  const recipes = useAppSelector(selectSortedRecipes);
  const totalCount = useAppSelector(selectRecipes).recipes.length;
  const isLoaded = useAppSelector(selectRecipeLoading);
  const sortBy = useAppSelector(selectSortBy);
  const { search } = useAppSelector(selectFilters);
  const dispatch = useAppDispatch();
  // The cards catch up in the background, so typing and dragging sliders stay smooth
  const listed = useDeferredValue(recipes);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    dispatch(loadRecipesAsync());
  }, [dispatch]);

  useEffect(() => {
    if (isLoaded) {
      startTransition(() => setShowAll(true));
    }
  }, [isLoaded]);

  return (
    <Grid container item xs={12} spacing={1}>
      <Grid container item xs={12} justifyContent="space-between" alignItems="center" rowGap={1} sx={{ mb: 1 }}>
        <Stack direction="row" spacing={2} alignItems="center" sx={{ width: { xs: "100%", sm: "auto" } }}>
          <TextField
            type="search"
            size="small"
            color="secondary"
            label="Search recipes"
            value={search}
            onChange={e => dispatch(setSearch(e.target.value))}
            sx={{ flex: { xs: 1, sm: "none" }, minWidth: 0, width: { sm: 280 } }}
          />
          <Typography variant="body2" sx={{ flexShrink: 0 }}>
            Showing {recipes.length} of {totalCount} recipes
          </Typography>
        </Stack>
        <Stack direction="row" spacing={2} alignItems="center" sx={{ width: { xs: "100%", sm: "auto" } }}>
          <TextField
            select
            size="small"
            color="secondary"
            label="Sort by"
            value={sortBy}
            onChange={e => dispatch(setSortBy(e.target.value as RecipeSort))}
            sx={{ minWidth: { sm: 200 }, flex: { xs: 1, sm: "none" } }}
          >
            {SORT_OPTIONS.map(o => (
              <MenuItem value={o.value} key={o.value}>{o.label}</MenuItem>
            ))}
          </TextField>
          <RandomRecipe />
        </Stack>
      </Grid>
      {isLoaded && recipes.length === 0 && (
        <Grid item xs={12}>
          <Typography variant="h6">No recipes match these filters</Typography>
        </Grid>
      )}
      {(showAll ? listed : recipes.slice(0, FIRST_CARDS)).map((r, i) => (
        <Grid container item xs={12} sm={6} md={4} lg={3} justifyContent="space-evenly" alignItems="stretch" key={r.name}>
          <SingleRecipe recipe={r} eager={i < EAGER_PHOTOS} />
        </Grid>
      ))}
    </Grid>
  );
};
