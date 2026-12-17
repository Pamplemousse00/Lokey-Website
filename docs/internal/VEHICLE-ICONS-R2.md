# Review vehicles

All 50 model icons and the unbranded default (vehicle-generic.webp) ship in assets/vehicle-icons. Deploy the site as usual. No upload or database change is required. The year and trim stay in each review.

The browser maps known models to a fixed key in assets/js/script.js. For example, both 2012 Honda Civic and 2026 Honda Civic Touring request /api/vehicle-icons/honda-civic?v=12. Unknown vehicles display the generic icon.

An optional private R2 bucket bound as VEHICLE_ICONS takes priority. Upload extracted .webp files at its root with their exact filenames. Replace any earlier files with matching names. The endpoint accepts only listed model keys and WebP objects up to 128 KiB. Missing objects or an unavailable bucket redirect to the packaged images. Purge cached URLs after replacing old artwork if needed.

To add a model, include its transparent 200 by 200 WebP in assets/vehicle-icons, add its key to reviewModels and to the allowlist in functions/api/vehicle-icons/[key].js, then test the model with and without a year.
