// Fetches one of the site's data files. Gives null when there's no such file: the dev server answers
// unknown paths with the app's HTML, so anything that isn't JSON counts as missing too.
export const getJson = async <T>(url: string): Promise<T | null> => {
  const response = await fetch(url);
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for ${url}`);
  }
  return response.headers.get("content-type")?.includes("json") ? response.json() : null;
};

// For files the site can't do without
export const getRequiredJson = async <T>(url: string): Promise<T> => {
  const data = await getJson<T>(url);
  if (data == null) {
    throw new Error(`${url} is missing`);
  }
  return data;
};
