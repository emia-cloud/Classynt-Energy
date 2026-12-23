// Supabase Edge Function: verify-flutterwave-payment
// Turn OFF "Verify JWT" in Edge Function settings so payment callbacks verify cleanly.
// Optional email receipt secrets: RESEND_API_KEY, RESEND_FROM_EMAIL

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

function getCorsHeaders(req: Request) {
  const configured = (Deno.env.get("STORE_SITE_URL") ?? "https://energy.classynt.com")
    .split(",")
    .map((s) => s.trim().replace(/\/$/, ""))
    .filter(Boolean);
  const reqOrigin = (req.headers.get("Origin") ?? "").replace(/\/$/, "");
  const allowed =
    reqOrigin &&
    (configured.includes(reqOrigin) ||
      reqOrigin === "http://localhost:3000" ||
      reqOrigin === "http://127.0.0.1:3000")
      ? reqOrigin
      : configured[0] || "https://energy.classynt.com";
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function sendReceiptEmail(order: Record<string, unknown>) {
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const fromEmail = Deno.env.get("RESEND_FROM_EMAIL") ?? "orders@energy.classynt.com";
  if (!resendKey) return;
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
        html: `<p>Hi ${escapeHtml(order.customer_name)},</p><p>Thank you for shopping with Classynt Energy! Your payment for order <strong>${escapeHtml(order.order_ref)}</strong> has been verified.</p><p>Total paid: <strong>${escapeHtml(order.currency_paid)} ${escapeHtml(order.total_charged)}</strong></p><p>We are preparing your package for dispatch via ${escapeHtml(order.carrier_name)}.</p>`,
      }),
    });
  } catch {
    // Email failure must never block payment verification
  }
}

async function sendWhatsAppOrderAlert(order: Record<string, unknown>) {
  const text = `New Paid Order: ${String(order.order_ref)}\nCustomer: ${String(order.customer_name)} (${String(order.customer_phone)})\nTotal: ${String(order.currency_paid)} ${String(order.total_charged)}\nLocation: ${String(order.state_region)}, ${String(order.country_code)}`;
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
          text: { body: text },
        }),
      });
      return;
    }
    const cmbPhone = Deno.env.get("CALLMEBOT_PHONE");
    const cmbKey = Deno.env.get("CALLMEBOT_API_KEY");
    if (cmbPhone && cmbKey) {
      await fetch(
        `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(cmbPhone)}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(cmbKey)}`,
      );
    }
  } catch {
    // Never block payment verification
  }
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const flwSecretKey = Deno.env.get("FLUTTERWAVE_SECRET_KEY");
    if (!flwSecretKey) throw new Error("Missing FLUTTERWAVE_SECRET_KEY.");

    const { transactionId, txRef } = (await req.json()) as {
      transactionId: string;
      txRef: string;
    };

    const cleanTxId = String(transactionId ?? "").trim();
    const cleanTxRef = String(txRef ?? "").trim();

    if (!cleanTxId || !cleanTxRef || !/^\d+$/.test(cleanTxId) || !/^[A-Z0-9_-]{4,80}$/i.test(cleanTxRef)) {
      return new Response(JSON.stringify({ error: "Valid transactionId and txRef are required." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select("*")
      .eq("flw_tx_ref", cleanTxRef)
      .single();

    if (orderErr || !order) {
      return new Response(JSON.stringify({ error: "Order not found." }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (order.payment_status === "paid") {
      return new Response(
        JSON.stringify({
          verified: true,
          orderRef: order.order_ref,
          status: "paid",
          amount: Number(order.total_charged),
          currency: order.currency_paid,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const verifyRes = await fetch(
      `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(cleanTxId)}/verify`,
      {
        headers: { Authorization: `Bearer ${flwSecretKey}` },
      },
    );
    const verifyJson = await verifyRes.json();
    const tx = verifyJson?.data;

    const txAmount = Number(tx?.amount);
    const expectedAmount = Number(order.total_charged);
    const txRefMatches = String(tx?.tx_ref ?? "") === String(order.flw_tx_ref);
    const amountMatches =
      Number.isFinite(txAmount) &&
      Number.isFinite(expectedAmount) &&
      txAmount >= expectedAmount &&
      String(tx?.currency ?? "").toUpperCase() === String(order.currency_paid).toUpperCase() &&
      txRefMatches;

    if (verifyRes.ok && tx?.status === "successful" && amountMatches) {
      // Atomic conditional claim so concurrent callback + webhook never send duplicate receipts/alerts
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

      await supabase.rpc("decrement_order_stock", { p_order_id: order.id });
      if (claimed) {
        await sendReceiptEmail(order as Record<string, unknown>);
        await sendWhatsAppOrderAlert(order as Record<string, unknown>);
      }

      return new Response(
        JSON.stringify({
          verified: true,
          orderRef: order.order_ref,
          status: "paid",
          amount: Number(order.total_charged),
          currency: order.currency_paid,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Only flip order to failed if Flutterwave explicitly confirms THIS exact transaction reference failed
    if (verifyRes.ok && txRefMatches && tx?.status === "failed") {
      await supabase
        .from("orders")
        .update({ payment_status: "failed" })
        .eq("id", order.id)
        .eq("payment_status", "pending");
    }

    return new Response(
      JSON.stringify({ verified: false, orderRef: order.order_ref, status: "failed" }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("verify-flutterwave-payment error:", err);
    return new Response(
      JSON.stringify({ error: "Unable to verify payment right now. Please contact support if charged." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
