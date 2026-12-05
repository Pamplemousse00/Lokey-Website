export function getNotifyEmailConfig(env) {
  const recipients = String(env.LAUNCH_NOTIFY_TO_EMAIL || env.CONTACT_TO_EMAIL || "neerajsbb@gmail.com")
    .split(/[,;\n]+/)
    .map(address => address.trim().toLowerCase())
    .filter(Boolean);

  return {
    apiKey: String(env.RESEND_API_KEY || "").trim(),
    from: String(env.LAUNCH_NOTIFY_FROM_EMAIL || env.CONTACT_FROM_EMAIL || "").trim(),
    to: [...new Set(recipients)],
  };
}
