// Saves small WebP copies of each recipe's photo to public/photos, so the site doesn't load the
// full-size originals (up to 6 MB each) from the recipes' own sites. Sets `photo` on the recipe to
// the copies' file name, which includes a hash of the `image` URL: change `image` and the next run
// makes new copies. Only recipes without up-to-date copies are fetched. Run after `bun details`,
// which sets the ids the files are named after.
//
// Usage: bun photos [--force]

const fs = require("fs");
const path = require("path");
const { createHash } = require("crypto");
const sharp = require("sharp");

const PUBLIC = path.join(__dirname, "..", "public");
const RECIPES_FILE = path.join(PUBLIC, "recipes-dinner.json");
const PHOTOS_DIR = path.join(PUBLIC, "photos");
// Cards use the small one, recipe pages and the kitchen slideshow the large one (see src/app/photo.ts)
const WIDTHS = [640, 1280];
const QUALITY = 72;
const CONCURRENCY = 8;
const TIMEOUT_MS = 30000;
// Some sites drop connections that claim to be a full Chrome but aren't
const USER_AGENT = "Mozilla/5.0";

const fileFor = (photo, width) => path.join(PHOTOS_DIR, `${photo}-${width}.webp`);

const readOriginal = async (image) => {
  if (!/^https?:/.test(image)) {
    return fs.readFileSync(path.join(PUBLIC, image));
  }
  const response = await fetch(image, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return Buffer.from(await response.arrayBuffer());
};

const main = async () => {
  const force = process.argv.includes("--force");
  const data = JSON.parse(fs.readFileSync(RECIPES_FILE, "utf8"));
  fs.mkdirSync(PHOTOS_DIR, { recursive: true });

  const nameFor = (r) => `${r.id}-${createHash("sha256").update(r.image).digest("hex").slice(0, 8)}`;
  const upToDate = (r) => r.photo === nameFor(r) && WIDTHS.every((w) => fs.existsSync(fileFor(r.photo, w)));
  const todo = data.recipes.filter((r) => r.image && r.id && (force || !upToDate(r)));
  console.log(`Shrinking photos for ${todo.length} of ${data.recipes.length} recipes...`);

  const failures = [];
  let next = 0;
  const worker = async () => {
    while (next < todo.length) {
      const recipe = todo[next++];
      const photo = nameFor(recipe);
      try {
        const original = await readOriginal(recipe.image);
        for (const width of WIDTHS) {
          await sharp(original)
            .rotate()
            .resize({ width, withoutEnlargement: true })
            .webp({ quality: QUALITY })
            .toFile(fileFor(photo, width));
        }
        recipe.photo = photo;
      } catch (error) {
        // Copies of an earlier photo would be wrong now; without `photo` the site uses the original
        if (recipe.photo !== photo) delete recipe.photo;
        failures.push(`${recipe.name} (${recipe.image}): ${error.message}`);
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  fs.writeFileSync(RECIPES_FILE, JSON.stringify(data, null, 2) + "\n");

  // Clear out copies no recipe uses any more
  const used = new Set(data.recipes.flatMap((r) => (r.photo ? WIDTHS.map((w) => path.basename(fileFor(r.photo, w))) : [])));
  fs.readdirSync(PHOTOS_DIR)
    .filter((f) => f.endsWith(".webp") && !used.has(f))
    .forEach((f) => fs.unlinkSync(path.join(PHOTOS_DIR, f)));

  console.log(`Shrank ${todo.length - failures.length} photos.`);
  if (failures.length > 0) {
    // Not an error: the site falls back to the original photo
    console.log(`\nStill using the original photo for ${failures.length} recipes:`);
    failures.forEach((f) => console.log(`  - ${f}`));
  }
};

main();
