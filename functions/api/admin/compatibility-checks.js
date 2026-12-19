import { json } from "../../_lib/http.js";
import { isAdminRequest } from "../../_lib/security.js";

export async function onRequestGet({request,env}) {
  if (!isAdminRequest(request,env)) return json({success:false,error:"Unauthorized."},401);
  try {
    const [stats, top, recent] = await env.DB.batch([
      env.DB.prepare(`SELECT COUNT(*) AS total, COUNT(DISTINCT tab_id) AS tabs,
        COUNT(CASE WHEN datetime(checked_at)>=datetime('now','-7 days') THEN 1 END) AS week
        FROM compatibility_checks`),
      env.DB.prepare(`SELECT make, model, COUNT(*) AS checks, COUNT(DISTINCT tab_id) AS tabs,
        MAX(checked_at) AS latest FROM compatibility_checks GROUP BY make, model
        ORDER BY checks DESC, latest DESC LIMIT 50`),
      env.DB.prepare("SELECT * FROM compatibility_checks ORDER BY id DESC LIMIT 100")
    ]);
    return json({success:true, stats:stats.results[0], top:top.results, recent:recent.results});
  } catch (error) {
    console.error("Compatibility report unavailable",error);
    return json({success:false,error:"Could not load checks. Verify D1 migration V9."},500);
  }
}
