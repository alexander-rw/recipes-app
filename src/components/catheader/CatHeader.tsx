import React from "react";
import Grid from '@mui/material/Grid';
import { Stack, Typography } from "@mui/material";
import { headerFont } from "../../styles/mui/theme";
import { View } from "../../app/route";

const BEAN = { src: "./bean.webp", alt: "a white cat called Bean" };
const PEI_PEI = { src: "./pei-pei.webp", alt: "a black cat called Pei Pei" };
const PENGUIN = { src: "./penguin.webp", alt: "a black and white cat called Penguin" };

const catFor = (view: View) => (view === "world" ? PEI_PEI : view === "eat" ? PENGUIN : BEAN);

/** Fetch every tab's cat, so that it's there as soon as the tab is opened. */
export const preloadCats = () => {
  for (const { src } of [BEAN, PEI_PEI, PENGUIN]) {
    new Image().src = src;
  }
};

export const CatHeader = ({ view }: { view: View }) => {
  const { src, alt } = catFor(view);
  return (
    <Grid item xs={12}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        alignItems="center"
        justifyContent="center"
        spacing={{ xs: 1, sm: 4 }}
      >
        <img src={src} alt={alt} width={192} height={192} />
        <Typography variant="h2" color="primary" sx={{ fontFamily: headerFont, fontWeight: 400 }}>Hungry?</Typography>
      </Stack>
    </Grid>
  );
};
