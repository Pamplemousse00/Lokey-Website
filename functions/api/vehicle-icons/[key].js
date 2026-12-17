const models = new Set([
  "bmw-5-series",
  "ford-f-150",
  "chevrolet-silverado-1500",
  "toyota-camry",
  "honda-cr-v",
  "honda-accord",
  "toyota-rav4",
  "honda-civic",
  "toyota-corolla",
  "toyota-tacoma",
  "ram-1500",
  "gmc-sierra-1500",
  "ford-explorer",
  "ford-escape",
  "chevrolet-equinox",
  "nissan-altima",
  "ford-f-250-super-duty",
  "jeep-grand-cherokee",
  "nissan-rogue",
  "toyota-highlander",
  "toyota-tundra",
  "chevrolet-silverado-2500hd",
  "subaru-outback",
  "subaru-forester",
  "chevrolet-tahoe",
  "honda-pilot",
  "jeep-wrangler",
  "ford-fusion",
  "toyota-4runner",
  "hyundai-elantra",
  "nissan-sentra",
  "honda-odyssey",
  "toyota-sienna",
  "chevrolet-malibu",
  "hyundai-sonata",
  "ford-mustang",
  "mazda-cx-5",
  "ford-edge",
  "hyundai-tucson",
  "hyundai-santa-fe",
  "chevrolet-traverse",
  "jeep-cherokee",
  "nissan-pathfinder",
  "dodge-grand-caravan",
  "kia-sorento",
  "ford-focus",
  "toyota-prius",
  "lexus-rx",
  "subaru-crosstrek",
  "volkswagen-jetta"
]);
// Optional private R2 bucket. Only normalized car icon keys are publicly served.
const FALLBACK = '/assets/vehicle-icons/vehicle-generic.webp';
function fallback(key) {
  return new Response(null, { status: 302, headers: { Location: models.has(key) ? `/assets/vehicle-icons/${key}.webp` : FALLBACK, 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff' } });
}
export async function onRequestGet(context) {
  const key = String(context.params.key || '');
  if (!models.has(key) || !context.env.VEHICLE_ICONS) return fallback(key);
  try {
    const icon = await context.env.VEHICLE_ICONS.get(`${key}.webp`);
    if (!icon || !icon.body || icon.size < 12 || icon.size > 131072) return fallback(key);
    return new Response(icon.body, { headers: {
      'Content-Type': 'image/webp', 'Content-Length': String(icon.size),
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
      'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox"
    } });
  } catch (error) {
    console.error('Vehicle icon lookup failed:', error);
    return fallback(key);
  }
}
