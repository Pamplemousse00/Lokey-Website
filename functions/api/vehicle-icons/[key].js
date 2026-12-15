// Optional private R2 bucket. Only normalized car icon keys are publicly served.
const FALLBACK = '/assets/vehicle-generic.svg';
function fallback() {
  return new Response(null, { status: 302, headers: { Location: FALLBACK, 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff' } });
}
export async function onRequestGet(context) {
  const key = String(context.params.key || '');
  if (key.length > 110 || !/^\d{4}-[a-z0-9]+(?:-[a-z0-9]+)+$/.test(key) || !context.env.VEHICLE_ICONS) return fallback();
  try {
    const icon = await context.env.VEHICLE_ICONS.get(`${key}.webp`);
    if (!icon || !icon.body || icon.size < 12 || icon.size > 131072) return fallback();
    return new Response(icon.body, { headers: {
      'Content-Type': 'image/webp', 'Content-Length': String(icon.size),
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
      'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox"
    } });
  } catch (error) {
    console.error('Vehicle icon lookup failed:', error);
    return fallback();
  }
}
