// Supabase Edge Function: flutterwave-webhook
// Turn OFF "Verify JWT" in Edge Function settings for this webhook.
// Secrets: FLUTTERWAVE_WEBHOOK_HASH, FLUTTERWAVE_SECRET_KEY, (optional) RESEND_API_KEY, RESEND_FROM_EMAIL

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

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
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
    if (payload?.event && String(payload.event) !== "charge.completed") {
      return new Response("Ignored", { status: 200 });
    }
    const txId = String(payload?.data?.id ?? "").trim();
    const txRef = String(payload?.data?.tx_ref ?? "").trim();

    if (!txId || !txRef || !/^\d+$/.test(txId)) {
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

    const verifyRes = await fetch(
      `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(String(txId))}/verify`,
      { headers: { Authorization: `Bearer ${flwSecretKey}` } },
    );
    const verifyJson = await verifyRes.json();
    const tx = verifyJson?.data;

    const txAmount = Number(tx?.amount);
    const expectedAmount = Number(order.total_charged);

    if (
      verifyRes.ok &&
      tx?.status === "successful" &&
      String(tx.tx_ref) === String(order.flw_tx_ref) &&
      String(tx.currency).toUpperCase() === String(order.currency_paid).toUpperCase() &&
      Number.isFinite(txAmount) &&
      Number.isFinite(expectedAmount) &&
      txAmount >= expectedAmount
    ) {
      const { data: claimed } = await supabase
        .from("orders")
        .update({
          payment_status: "paid",
          fulfillment_status: "processing",
          flw_transaction_id: String(tx.id),
        })
        .eq("id", order.id)
        .eq("payment_status", "pending")
        .select("id")
        .maybeSingle();

      // Atomic, idempotent stock deduction + promo usage count increment
      await supabase.rpc("decrement_order_stock", { p_order_id: order.id });

      if (!claimed) {
        return new Response("OK", { status: 200 });
      }

      const resendKey = Deno.env.get("RESEND_API_KEY");
      const fromEmail = Deno.env.get("RESEND_FROM_EMAIL") ?? "orders@energy.classynt.com";
      if (resendKey) {
        try {
          await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${resendKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: fromEmail,
              to: [String(order.customer_email)],
              subject: `Order confirmed — ${String(order.order_ref)}`,
              html: `<p>Hi ${escapeHtml(order.customer_name)},</p><p>Your payment for order <strong>${escapeHtml(order.order_ref)}</strong> has been received. Total: <strong>${escapeHtml(order.currency_paid)} ${escapeHtml(order.total_charged)}</strong>.</p>`,
            }),
          });
        } catch {
          // ignore email errors
        }
      }
      // Send optional WhatsApp alert to store owner/staff
      const waText = `New Paid Order: ${String(order.order_ref)}\nCustomer: ${String(order.customer_name)} (${String(order.customer_phone)})\nTotal: ${String(order.currency_paid)} ${String(order.total_charged)}\nLocation: ${String(order.state_region)}, ${String(order.country_code)}`;
      try {
        const metaToken = Deno.env.get("WHATSAPP_CLOUD_TOKEN");
        const metaPhoneId = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID");
        const adminNumber = (Deno.env.get("ADMIN_WHATSAPP_NUMBER") ?? "").replace(/[^\d]/g, "");
        if (metaToken && metaPhoneId && adminNumber) {
          await fetch(`https://graph.facebook.com/v20.0/${metaPhoneId}/messages`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${metaToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              to: adminNumber,
              type: "text",
              text: { body: waText },
            }),
          });
        } else {
          const cmbPhone = Deno.env.get("CALLMEBOT_PHONE");
          const cmbKey = Deno.env.get("CALLMEBOT_API_KEY");
          if (cmbPhone && cmbKey) {
            await fetch(
              `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(cmbPhone)}&text=${encodeURIComponent(waText)}&apikey=${encodeURIComponent(cmbKey)}`,
            );
          }
        }
      } catch {
        // ignore alert errors
      }
    }

    return new Response("OK", { status: 200 });
  } catch {
    return new Response("Webhook error", { status: 500 });
  }
});
