// Bind only a dedicated bucket of public vehicle artwork.
export async function onRequestGet({request, env, params}) {
  const key = String(params.key || "");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key) || key.length > 120) return new Response(null, {status:404});
  const name = key + ".webp";
  const headers = {
    "Content-Type":"image/webp", "Cache-Control":"public, max-age=300",
    "X-Content-Type-Options":"nosniff", "Content-Security-Policy":"default-src 'none'; sandbox"
  };
  try {
    const asset = await env.ASSETS?.fetch(new Request(new URL("/assets/vehicle-icons/" + name, request.url)));
    if (asset?.status === 200 && asset.headers.get("content-type")?.startsWith("image/webp"))
      return new Response(asset.body, {headers});
    await asset?.body?.cancel();
  } catch (error) { console.warn("Local icon unavailable", error); }
  try {
    const icon = await env.VEHICLE_ICONS?.get(name);
    if (icon?.body && icon.size >= 12 && icon.size <= 131072) return new Response(icon.body, {headers});
    await icon?.body?.cancel();
  } catch (error) { console.warn("R2 icon unavailable", error); }
  // Allow the review card to retry a legacy alias before using its generic icon.
  return new Response(null, {status:404, headers:{"Cache-Control":"no-store"}});
}
