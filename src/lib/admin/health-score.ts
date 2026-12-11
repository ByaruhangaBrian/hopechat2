// Business health score (0–100) for the super-admin businesses list.
// A quick "who needs a call this week" signal, not a billing input.

export interface HealthInput {
  status: string;
  credits_remaining: number;
  whatsapp_connected: boolean;
  active_conversations_14d: number;
  last_activity_at: string | null;
}

export interface HealthResult {
  score: number;
  label: "Healthy" | "Watch" | "At risk";
  reasons: string[];
}

const DAY = 86_400_000;

export function healthScore(b: HealthInput, now: number = Date.now()): HealthResult {
  const reasons: string[] = [];
  let score = 0;

  // WhatsApp connected: nothing works without it (25)
  if (b.whatsapp_connected) score += 25;
  else reasons.push("WhatsApp not connected");

  // Recent activity (35)
  const idleDays = b.last_activity_at ? (now - new Date(b.last_activity_at).getTime()) / DAY : Infinity;
  if (idleDays <= 3) score += 35;
  else if (idleDays <= 7) score += 25;
  else if (idleDays <= 14) score += 12;
  else reasons.push(b.last_activity_at ? `No messages for ${Math.floor(idleDays)} days` : "No conversations yet");

  // Volume over the last two weeks (20)
  const v = b.active_conversations_14d;
  if (v >= 20) score += 20;
  else if (v >= 5) score += 14;
  else if (v >= 1) score += 7;

  // Credits left (20)
  if (b.credits_remaining >= 200) score += 20;
  else if (b.credits_remaining >= 50) score += 10;
  else reasons.push(b.credits_remaining <= 0 ? "Out of credits" : "Credits running low");

  if (b.status === "past_due") {
    score -= 20;
    reasons.push("Payment past due");
  } else if (b.status === "canceled") {
    score = Math.min(score, 10);
    reasons.push("Canceled");
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const label = score >= 70 ? "Healthy" : score >= 40 ? "Watch" : "At risk";
  return { score, label, reasons };
}
