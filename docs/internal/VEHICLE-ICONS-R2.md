# Review vehicle icons

Add a transparent 200 × 200 WebP in `assets/vehicle-icons/` and redeploy. No JavaScript or database edit is needed to attach artwork to an existing vehicle. Adding an image does not add a new entry to the compatibility catalogue.

Use the exact make and model from the dropdown, omit the year, lowercase the name, remove accents, periods and straight apostrophes, then replace each run of other non-alphanumeric characters with one hyphen. Trim leading and trailing hyphens. For example, Honda CR-V uses `honda-cr-v.webp` and Volkswagen ID. Buzz uses `volkswagen-id-buzz.webp`. Replace the file under the same name to update it. Clear cached copies if necessary.

The Dodge Ram 1500 and Toyota Prius Prime files initially share artwork with Ram 1500 and Toyota Prius respectively. Each can be replaced independently. Keep vehicle-generic.webp as the fallback.

The optional private VEHICLE_ICONS bucket takes priority for indexed filenames only. Upload those WebPs at the bucket root, up to 128 KiB each. Missing objects redirect to bundled files. The browser requests newly added, unindexed files directly from the static folder. Only if extending private R2 overrides to a new model, add the key to both reviewModels in assets/js/script.js and models in functions/api/vehicle-icons/[key].js. Older free-text reviews may use aliases when their exact filename is unavailable.
