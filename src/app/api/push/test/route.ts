import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isPushConfigured, sendTestPush } from "@/lib/push/send";
import { checkRateLimitShared } from "@/lib/rate-limit-shared";
import { RATE_LIMITS, rateLimitResponse } from "@/lib/rate-limit";

/** Send a test notification to the signed-in user's own devices. */
export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const limit = await checkRateLimitShared(`push-test:${user.id}`, RATE_LIMITS.push);
  if (!limit.success) return rateLimitResponse(limit);
  if (!isPushConfigured()) {
    return NextResponse.json({ error: "Push notifications are not configured on this server" }, { status: 503 });
  }
  const delivered = await sendTestPush(user.id);
  if (!delivered) {
    return NextResponse.json({ error: "No active devices. Turn notifications off and on again." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, delivered });
}
