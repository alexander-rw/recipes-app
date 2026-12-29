import { memo } from 'react';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import CardMedia from '@mui/material/CardMedia';
import { Box, Button, CardActions, Typography } from '@mui/material';
import { Recipe } from '../../types/Recipe';
import { usePhoto } from '../../app/photo';
import { openRecipe } from '../../app/route';

const IMAGE_ASPECT_RATIO = "16 / 10";

const NoPreview = () => (
  <Box sx={{
    aspectRatio: IMAGE_ASPECT_RATIO,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    bgcolor: "divider",
  }}>
    <Typography variant="body2" color="text.secondary">No preview</Typography>
  </Box>
);

interface SingleRecipeProps {
  recipe: Recipe;
  // On screen from the start, so its photo shouldn't wait to be scrolled to
  eager?: boolean;
}

// Memoised, as there are hundreds of these and the list renders on every search keystroke
export const SingleRecipe = memo(({ recipe, eager = false }: SingleRecipeProps) => {
  const photo = usePhoto(recipe, 640);

  return (
    <Card variant="outlined" sx={{ width: "100%", display: "flex", flexDirection: "column" }}>
      {photo.src
        ? <CardMedia
            component="img"
            image={photo.src}
            alt=""
            loading={eager ? "eager" : "lazy"}
            decoding="async"
            // Some sites block images requested from other sites' pages
            referrerPolicy="no-referrer"
            onError={photo.onError}
            sx={{ aspectRatio: IMAGE_ASPECT_RATIO, objectFit: "cover" }}
          />
        : <NoPreview />}
      <CardHeader title={recipe.name} subheader={recipe.mealType} titleTypographyProps={{
        fontWeight: "fontWeightBold",
        minHeight: "70px",
      }} />
      <CardContent sx={{ py: 0 }}>
        <Typography variant="h6">
          {recipe.timeTakenToCook} mins
        </Typography>
      </CardContent>
      <CardActions sx={{ mt: "auto" }}>
        <Button variant="outlined" fullWidth onClick={() => openRecipe(recipe.id)}>Open Recipe</Button>
      </CardActions>
    </Card>
  );
});
