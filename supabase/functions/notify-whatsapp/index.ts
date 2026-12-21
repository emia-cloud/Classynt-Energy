// Supabase Edge Function: notify-whatsapp
// Sends WhatsApp order alerts to the store owner/staff when an order is placed or paid.
// Supports TWO optional providers (configure whichever you prefer in Edge Function Secrets):
//   1) Official Meta WhatsApp Business Cloud API:
//        WHATSAPP_CLOUD_TOKEN
//        WHATSAPP_PHONE_NUMBER_ID
//        ADMIN_WHATSAPP_NUMBER (international digits, e.g. 2348031234567)
//   2) Simple Free Personal Alert via CallMeBot (for solo owners):
//        CALLMEBOT_PHONE (e.g. +2348031234567)
//        CALLMEBOT_API_KEY
// Turn OFF "Verify JWT" only if invoked anonymously, OR invoke server-side with service role.

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const allowedOrigin = Deno.env.get("STORE_SITE_URL") ?? "*";
const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export async function sendAdminWhatsAppAlert(message: string): Promise<{ sent: boolean; via?: string }> {
  const metaToken = Deno.env.get("WHATSAPP_CLOUD_TOKEN");
  const metaPhoneId = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID");
  const adminNumber = (Deno.env.get("ADMIN_WHATSAPP_NUMBER") ?? "").replace(/[^\d]/g, "");

  if (metaToken && metaPhoneId && adminNumber) {
    const res = await fetch(`https://graph.facebook.com/v20.0/${metaPhoneId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${metaToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: adminNumber,
        type: "text",
        text: { body: message },
      }),
    });
    if (res.ok) return { sent: true, via: "meta_cloud" };
  }

  const cmbPhone = Deno.env.get("CALLMEBOT_PHONE");
  const cmbKey = Deno.env.get("CALLMEBOT_API_KEY");
  if (cmbPhone && cmbKey) {
    const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(cmbPhone)}&text=${encodeURIComponent(message)}&apikey=${encodeURIComponent(cmbKey)}`;
    const res = await fetch(url);
    if (res.ok) return { sent: true, via: "callmebot" };
  }

  return { sent: false };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const { message } = (await req.json()) as { message?: string };
    const clean = String(message ?? "").trim().slice(0, 1500);
    if (!clean) {
      return new Response(JSON.stringify({ error: "Message required." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const result = await sendAdminWhatsAppAlert(clean);
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ sent: false, error: err instanceof Error ? err.message : "Error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
