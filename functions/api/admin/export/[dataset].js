import { json, methodNotAllowed } from "../../../_lib/http.js";
import { isAdminRequest } from "../../../_lib/security.js";

const csvCell = (value) => {
  if (value == null) return "";
  const raw = String(value);
  const text = /^\s*[=+@-]/.test(raw) ? "'" + raw : raw;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

const toCsv = (headers, rows) => {
  const lines = [headers.map(csvCell).join(",")];
  for (const row of rows) {
    lines.push(headers.map((header) => csvCell(row[header])).join(","));
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
};

const exportDefinitions = {
  reviews: {
    filename: "lokey-reviews.csv",
    headers: [
      "id", "name", "country", "vehicle", "rating", "title", "body",
      "order_number", "purchase_email", "verified", "verification_status",
      "approved", "moderation_status", "created_at", "updated_at",
      "approved_at", "rejected_at",
    ],
    sql: `
      SELECT id, name, country, vehicle, rating, title, body, order_number,
             purchase_email, verified, verification_status, approved,
             moderation_status, created_at, updated_at, approved_at, rejected_at
      FROM reviews
      ORDER BY created_at DESC, id DESC
      LIMIT 10000
    `,
  },
  "vehicle-requests": {
    filename: "lokey-vehicle-requests.csv",
    headers: ["id", "year", "make", "model", "battery_sizes", "status", "submitted_at", "page_url", "user_agent"],
    sql: `
      SELECT id, year, make, model, battery_sizes, status, submitted_at, page_url, user_agent
      FROM vehicle_requests
      ORDER BY submitted_at DESC, id DESC
      LIMIT 10000
    `,
  },
  "launch-notifications": {
    filename: "lokey-launch-notifications.csv",
    headers: ["id", "email", "status", "subscribed_at", "updated_at", "unsubscribed_at", "page_url", "user_agent"],
    sql: `
      SELECT id, email, status, subscribed_at, updated_at, unsubscribed_at, page_url, user_agent
      FROM launch_notifications
      ORDER BY subscribed_at DESC, id DESC
      LIMIT 10000
    `,
  },
  "contact-messages": {
    filename: "lokey-contact-messages.csv",
    headers: [
      "id", "name", "email", "topic", "order_number", "vehicle", "message",
      "delivery_status", "email_provider_id", "delivery_error", "submitted_at",
      "delivered_at", "page_url", "user_agent",
    ],
    sql: `
      SELECT id, name, email, topic, order_number, vehicle, message,
             delivery_status, email_provider_id, delivery_error, submitted_at,
             delivered_at, page_url, user_agent
      FROM contact_messages
      ORDER BY submitted_at DESC, id DESC
      LIMIT 10000
    `,
  },
  compatibility: {
    filename: "lokey-vehicles.csv",
    headers: ["id", "year", "make", "model", "status", "battery_sizes", "confidence", "source", "created_at", "updated_at"],
    sql: `
      SELECT id, year, make, model, status, battery_sizes, confidence, source, created_at, updated_at
      FROM vehicles
      ORDER BY make COLLATE NOCASE, model COLLATE NOCASE, year DESC
      LIMIT 20000
    `,
  },
  "tester-results": {
    filename: "lokey-tester-compatibility.csv",
    headers: ["year", "make", "model", "working_count", "not_working_count", "inconclusive_count", "status", "last_reported_at"],
    sql: `SELECT c.year, COALESCE(v.make,c.make) AS make, COALESCE(v.model,c.model) AS model,
          c.working_count, c.not_working_count, c.inconclusive_count, v.status, c.last_reported_at
          FROM vehicle_tester_counts c LEFT JOIN vehicles v ON v.year=c.year AND v.make_normalized=c.make_normalized AND v.model_normalized=c.model_normalized
          ORDER BY c.year DESC, c.make, c.model LIMIT 20000`,
  },
  "compatibility-checks": {
    filename: "lokey-compatibility-checks.csv",
    headers: ["checked_at","year","make","model","result","battery","country","tab_id"],
    sql: "SELECT checked_at,year,make,model,result,battery,country,tab_id FROM compatibility_checks ORDER BY id DESC LIMIT 10000",
  },
  "marketing": {
    filename: "lokey-marketing-opt-ins.csv",
    headers: ["email","opted_in_at","form_version"],
    sql: `SELECT n.email,m.opted_in_at,m.form_version FROM marketing_signups m
          JOIN launch_notifications n ON n.id=m.notification_id
          WHERE n.status='subscribed' ORDER BY m.opted_in_at DESC LIMIT 10000`,
  },
  "cart-events": {
    filename: "lokey-cart-events.csv",
    headers: ["id", "quantity", "source", "page_url", "created_at"],
    sql: `
      SELECT id, quantity, source, page_url, created_at
      FROM cart_events
      ORDER BY created_at DESC, id DESC
      LIMIT 10000
    `,
  },
  "audit-log": {
    filename: "lokey-admin-audit-log.csv",
    headers: ["id", "actor", "action", "entity_type", "entity_id", "summary", "details_json", "created_at"],
    sql: `
      SELECT id, actor, action, entity_type, entity_id, summary, details_json, created_at
      FROM admin_audit_log
      ORDER BY created_at DESC, id DESC
      LIMIT 10000
    `,
  },
};

export async function onRequestGet(context) {
  if (!isAdminRequest(context.request, context.env)) {
    return json({ success: false, error: "Unauthorized." }, 401);
  }

  const dataset = String(context.params.dataset || "").toLowerCase();
  const definition = exportDefinitions[dataset];
  if (!definition) {
    return json({ success: false, error: "Unknown export dataset." }, 404);
  }

  try {
    const result = await context.env.DB.prepare(definition.sql).all();
    return new Response(toCsv(definition.headers, result.results || []), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${definition.filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error(`CSV export error (${dataset}):`, error);
    return json({ success: false, error: "Could not create the CSV export." }, 500);
  }
}

export function onRequestPost() {
  return methodNotAllowed(["GET"]);
}
