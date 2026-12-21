// Supabase Edge Function: flutterwave-webhook
// Deploy: supabase functions deploy flutterwave-webhook --no-verify-jwt
// Secret required: supabase secrets set FLUTTERWAVE_WEBHOOK_HASH=<your-hash>

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const webhookHash = Deno.env.get("FLUTTERWAVE_WEBHOOK_HASH");
  const flwSecretKey = Deno.env.get("FLUTTERWAVE_SECRET_KEY");
  const signature = req.headers.get("verif-hash") ?? "";

  if (!webhookHash || !flwSecretKey || !timingSafeEqual(signature, webhookHash)) {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    const payload = await req.json();
    const txId = payload?.data?.id;
    const txRef = payload?.data?.tx_ref;

    if (!txId || !txRef) {
      return new Response("Ignored", { status: 200 });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: order } = await supabase
      .from("orders")
      .select("*")
      .eq("flw_tx_ref", txRef)
      .single();

    if (!order || order.payment_status === "paid") {
      return new Response("OK", { status: 200 });
    }

    // Re-verify directly with Flutterwave API before mutating order state
    const verifyRes = await fetch(
      `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(String(txId))}/verify`,
      { headers: { Authorization: `Bearer ${flwSecretKey}` } },
    );
    const verifyJson = await verifyRes.json();
    const tx = verifyJson?.data;

    if (
      verifyRes.ok &&
      tx?.status === "successful" &&
      String(tx.tx_ref) === String(order.flw_tx_ref) &&
      String(tx.currency).toUpperCase() === String(order.currency_paid).toUpperCase() &&
      Number(tx.amount) >= Number(order.total_charged)
    ) {
      await supabase
        .from("orders")
        .update({
          payment_status: "paid",
          fulfillment_status: "processing",
          flw_transaction_id: String(tx.id),
        })
        .eq("id", order.id);
    }

    return new Response("OK", { status: 200 });
  } catch {
    return new Response("Webhook error", { status: 500 });
  }
});
