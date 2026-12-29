import { useState } from "react";
import { Recipe } from "../types/Recipe";

// Widths of the copies `bun photos` saves: cards use the small one, full pages the large one
export type PhotoWidth = 640 | 1280;

// Our small copy first, then the original from the recipe's own site
export const photoSources = ({ photo, image }: Recipe, width: PhotoWidth): string[] =>
  [photo && `./photos/${photo}-${width}.webp`, image].filter((src): src is string => Boolean(src));

// The photo to show, moving on to the next source when one fails; undefined when there's none left
export const usePhoto = (recipe: Recipe, width: PhotoWidth) => {
  const [failures, setFailures] = useState(0);
  return {
    src: photoSources(recipe, width)[failures] as string | undefined,
    onError: () => setFailures(f => f + 1),
  };
};
