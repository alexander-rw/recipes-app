import { getRequiredJson } from "../../app/getJson";
import { Place } from "../../types/Place";

const placesUrl = "./places.json";

let request: Promise<Place[]> | null = null;
let loaded: Place[] | null = null;

// Fetches the places once and keeps them, so they can be loaded before the tab is opened
export const loadPlaces = (): Promise<Place[]> => {
  request ??= getRequiredJson<{ places: Place[] }>(placesUrl).then(
    data => (loaded = data.places),
    error => {
      // Try again next time
      request = null;
      throw error;
    },
  );
  return request;
};

// The places if they've already arrived, to show them without a loading message first
export const loadedPlaces = () => loaded;
