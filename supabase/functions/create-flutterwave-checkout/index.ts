// Supabase Edge Function: create-flutterwave-checkout
// Deploy: supabase functions deploy create-flutterwave-checkout
// Secrets required:
//   supabase secrets set FLUTTERWAVE_SECRET_KEY=FLWSECK-...
//   supabase secrets set STORE_SITE_URL=https://yourdomain.com

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const allowedOrigin = Deno.env.get("STORE_SITE_URL") ?? "*";
const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface CartItemInput {
  productId: string;
  quantity: number;
}

interface CheckoutPayload {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  countryCode: string;
  stateRegion: string;
  deliveryAddress: string;
  currency: "NGN" | "GHS";
  items: CartItemInput[];
}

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
    const siteUrl = (Deno.env.get("STORE_SITE_URL") ?? "http://localhost:3000").replace(/\/$/, "");

    if (!flwSecretKey) {
      throw new Error("FLUTTERWAVE_SECRET_KEY is not configured in Supabase secrets.");
    }

    const body = (await req.json()) as CheckoutPayload;
    if (!body.items?.length || body.items.length > 50) {
      return new Response(JSON.stringify({ error: "Cart is empty or invalid." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (
      !body.customerName?.trim() ||
      !body.customerEmail?.trim() ||
      !body.customerPhone?.trim() ||
      !body.deliveryAddress?.trim() ||
      !body.countryCode?.trim() ||
      !body.stateRegion?.trim()
    ) {
      return new Response(JSON.stringify({ error: "All delivery fields are required." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Fetch authoritative settings, shipping country, and product rows
    const [{ data: settings, error: settingsErr }, { data: country, error: countryErr }] =
      await Promise.all([
        supabase.from("store_settings").select("*").eq("id", 1).single(),
        supabase
          .from("shipping_countries")
          .select("*")
          .eq("iso_code", body.countryCode.toUpperCase())
          .eq("active", true)
          .single(),
      ]);

    if (settingsErr || !settings) throw new Error("Store settings unavailable.");
    if (countryErr || !country) {
      return new Response(JSON.stringify({ error: "Selected delivery country is not active." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const productIds = body.items.map((item) => item.productId);
    const { data: products, error: productsErr } = await supabase
      .from("products")
      .select("id, sku, title, price_ngn, stock_quantity, active, image_url")
      .in("id", productIds)
      .eq("active", true);

    if (productsErr || !products) throw new Error("Unable to load products.");

    const productMap = new Map(products.map((p) => [p.id, p]));
    let subtotalNgn = 0;
    const orderItems: Array<{
      product_id: string;
      product_title: string;
      product_sku: string;
      image_url: string;
      unit_price_ngn: number;
      quantity: number;
      line_total_ngn: number;
    }> = [];

    for (const item of body.items) {
      const qty = Math.floor(Number(item.quantity));
      if (!Number.isFinite(qty) || qty < 1 || qty > 50) {
        return new Response(JSON.stringify({ error: "Invalid item quantity." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const product = productMap.get(item.productId);
      if (!product) {
        return new Response(JSON.stringify({ error: "One or more products are unavailable." }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (product.stock_quantity < qty) {
        return new Response(
          JSON.stringify({ error: `Insufficient stock for ${product.title}.` }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      const unitPriceNgn = Number(product.price_ngn);
      const lineTotalNgn = unitPriceNgn * qty;
      subtotalNgn += lineTotalNgn;

      orderItems.push({
        product_id: product.id,
        product_title: product.title,
        product_sku: product.sku,
        image_url: product.image_url ?? "",
        unit_price_ngn: unitPriceNgn,
        quantity: qty,
        line_total_ngn: lineTotalNgn,
      });
    }

    const freeThreshold = Number(settings.free_shipping_threshold_ngn ?? 0);
    const qualifiesFreeShipping =
      country.iso_code === "NG" && freeThreshold > 0 && subtotalNgn >= freeThreshold;
    const shippingFeeNgn = qualifiesFreeShipping ? 0 : Number(country.base_fee_ngn);
    const totalNgn = subtotalNgn + shippingFeeNgn;

    const currencyPaid: "NGN" | "GHS" = body.currency === "GHS" ? "GHS" : "NGN";
    const exchangeRate = currencyPaid === "GHS" ? Number(settings.ngn_to_ghs_rate) : 1;
    const totalCharged =
      currencyPaid === "GHS" ? Math.round(totalNgn * exchangeRate * 100) / 100 : Math.round(totalNgn);

    const randomSuffix = crypto.randomUUID().slice(0, 6).toUpperCase();
    const orderRef = `CE-${randomSuffix}`;
    const txRef = `CLASSYNT-${orderRef}-${Date.now()}`;

    const { data: createdOrder, error: orderErr } = await supabase
      .from("orders")
      .insert({
        order_ref: orderRef,
        customer_name: body.customerName.trim(),
        customer_email: body.customerEmail.trim().toLowerCase(),
        customer_phone: body.customerPhone.trim(),
        country_code: country.iso_code,
        state_region: body.stateRegion.trim(),
        delivery_address: body.deliveryAddress.trim(),
        currency_paid: currencyPaid,
        exchange_rate_used: exchangeRate,
        subtotal_ngn: subtotalNgn,
        shipping_fee_ngn: shippingFeeNgn,
        total_ngn: totalNgn,
        total_charged: totalCharged,
        payment_status: "pending",
        fulfillment_status: "awaiting_payment",
        flw_tx_ref: txRef,
        carrier_name: country.carrier_name,
      })
      .select()
      .single();

    if (orderErr || !createdOrder) throw new Error("Could not create order record.");

    const { error: itemsErr } = await supabase.from("order_items").insert(
      orderItems.map((line) => ({
        ...line,
        order_id: createdOrder.id,
      })),
    );
    if (itemsErr) throw new Error("Could not record order items.");

    // Initialize Flutterwave Standard Payment
    const flwResponse = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${flwSecretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tx_ref: txRef,
        amount: totalCharged,
        currency: currencyPaid,
        redirect_url: `${siteUrl}/checkout/callback?order_ref=${encodeURIComponent(orderRef)}`,
        customer: {
          email: createdOrder.customer_email,
          phonenumber: createdOrder.customer_phone,
          name: createdOrder.customer_name,
        },
        customizations: {
          title: "Classynt Energy",
          description: `Order ${orderRef} · ${country.name} delivery`,
        },
        meta: {
          order_id: createdOrder.id,
          order_ref: orderRef,
        },
      }),
    });

    const flwData = await flwResponse.json();
    if (!flwResponse.ok || flwData.status !== "success" || !flwData.data?.link) {
      throw new Error(flwData?.message ?? "Flutterwave initialization failed.");
    }

    return new Response(
      JSON.stringify({
        orderRef,
        txRef,
        currency: currencyPaid,
        amount: totalCharged,
        paymentLink: flwData.data.link,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Checkout failed." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
