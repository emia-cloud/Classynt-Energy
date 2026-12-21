// Supabase Edge Function: verify-flutterwave-payment
// Deploy: supabase functions deploy verify-flutterwave-payment

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const allowedOrigin = Deno.env.get("STORE_SITE_URL") ?? "*";
const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req) => {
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

    if (!transactionId || !txRef) {
      return new Response(JSON.stringify({ error: "transactionId and txRef are required." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .select("*")
      .eq("flw_tx_ref", txRef)
      .single();

    if (orderErr || !order) {
      return new Response(JSON.stringify({ error: "Order not found." }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (order.payment_status === "paid") {
      return new Response(
        JSON.stringify({ verified: true, orderRef: order.order_ref, status: "paid" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const verifyRes = await fetch(
      `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(transactionId)}/verify`,
      {
        headers: { Authorization: `Bearer ${flwSecretKey}` },
      },
    );
    const verifyJson = await verifyRes.json();
    const tx = verifyJson?.data;

    const amountMatches =
      Number(tx?.amount) >= Number(order.total_charged) &&
      String(tx?.currency).toUpperCase() === String(order.currency_paid).toUpperCase() &&
      String(tx?.tx_ref) === String(order.flw_tx_ref);

    if (verifyRes.ok && tx?.status === "successful" && amountMatches) {
      await supabase
        .from("orders")
        .update({
          payment_status: "paid",
          fulfillment_status: "processing",
          flw_transaction_id: String(tx.id),
        })
        .eq("id", order.id);

      return new Response(
        JSON.stringify({ verified: true, orderRef: order.order_ref, status: "paid" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    await supabase
      .from("orders")
      .update({ payment_status: "failed" })
      .eq("id", order.id)
      .eq("payment_status", "pending");

    return new Response(
      JSON.stringify({ verified: false, orderRef: order.order_ref, status: "failed" }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Verification error." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
