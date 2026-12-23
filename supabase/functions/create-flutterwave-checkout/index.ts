// Supabase Edge Function: create-flutterwave-checkout
// Turn OFF "Verify JWT" in Edge Function settings so guest & signed-in shoppers can check out.
// Secrets: FLUTTERWAVE_SECRET_KEY, STORE_SITE_URL, (optional) RESEND_API_KEY, RESEND_FROM_EMAIL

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

interface CartItemInput {
  productId: string;
  variantId?: string | null;
  variantLabel?: string | null;
  quantity: number;
}

interface CheckoutPayload {
  customerId?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  recipientName?: string;
  countryCode: string;
  stateRegion: string;
  lgaDistrict?: string;
  digitalAddress?: string;
  postalCode?: string;
  deliveryAddress: string;
  landmark?: string;
  deliveryNotes?: string;
  promoCode?: string;
  paymentMethod?: "flutterwave" | "bank_transfer";
  currency: "NGN" | "GHS";
  items: CartItemInput[];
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
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const flwSecretKey = Deno.env.get("FLUTTERWAVE_SECRET_KEY");
    const siteUrl = (Deno.env.get("STORE_SITE_URL") ?? "https://energy.classynt.com")
      .split(",")[0]
      .trim()
      .replace(/\/$/, "");

    const body = (await req.json()) as CheckoutPayload;
    if (!Array.isArray(body.items) || !body.items.length || body.items.length > 50) {
      return new Response(JSON.stringify({ error: "Cart is empty or invalid." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const cleanName = String(body.customerName ?? "").trim().slice(0, 120);
    const cleanEmail = String(body.customerEmail ?? "").trim().toLowerCase().slice(0, 180);
    const cleanPhone = String(body.customerPhone ?? "").trim().slice(0, 30);
    const cleanAddress = String(body.deliveryAddress ?? "").trim().slice(0, 300);
    const cleanCountry = String(body.countryCode ?? "").trim().toUpperCase().slice(0, 2);
    const cleanRegion = String(body.stateRegion ?? "").trim().slice(0, 80);

    if (
      !cleanName ||
      !cleanEmail ||
      !cleanPhone ||
      !cleanAddress ||
      !cleanCountry ||
      !cleanRegion
    ) {
      return new Response(JSON.stringify({ error: "All required delivery fields must be completed." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return new Response(JSON.stringify({ error: "Please enter a valid email address." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Derive customer_id strictly from a verified JWT if signed in (never trust client body.customerId)
    let verifiedCustomerId: string | null = null;
    const authHeader = req.headers.get("Authorization") ?? "";
    if (authHeader.startsWith("Bearer ") && anonKey) {
      try {
        const userClient = createClient(supabaseUrl, anonKey, {
          global: { headers: { Authorization: authHeader } },
        });
        const { data: authData } = await userClient.auth.getUser();
        if (authData?.user?.id) {
          verifiedCustomerId = authData.user.id;
        }
      } catch {
        verifiedCustomerId = null;
      }
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Fetch authoritative settings, shipping country, and zone overrides
    const [{ data: settings, error: settingsErr }, { data: country, error: countryErr }] =
      await Promise.all([
        supabase.from("store_settings").select("*").eq("id", 1).maybeSingle(),
        supabase
          .from("shipping_countries")
          .select("*")
          .eq("iso_code", cleanCountry)
          .eq("active", true)
          .maybeSingle(),
      ]);

    if (settingsErr) {
      console.warn("store_settings read warning:", settingsErr.message);
    }
    const safeSettings = settings ?? {
      ngn_to_ghs_rate: 0.0098,
      free_shipping_threshold_ngn: 450000,
      vat_percent: 0,
      bank_transfer_enabled: false,
      brand_name: "Classynt Energy",
    };

    if (countryErr || !country) {
      if (countryErr) console.error("shipping_countries lookup error:", countryErr.message);
      return new Response(
        JSON.stringify({
          error: countryErr
            ? "Unable to verify shipping options right now. Please try again."
            : "Selected delivery country is not active.",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const paymentMethod: "flutterwave" | "bank_transfer" =
      body.paymentMethod === "bank_transfer" && safeSettings.bank_transfer_enabled
        ? "bank_transfer"
        : "flutterwave";

    if (paymentMethod === "flutterwave" && !flwSecretKey) {
      throw new Error("FLUTTERWAVE_SECRET_KEY is not configured in Supabase secrets.");
    }

    const productIds = Array.from(new Set(body.items.map((item) => item.productId)));
    const { data: products, error: productsErr } = await supabase
      .from("products")
      .select("id, sku, title, price_ngn, stock_quantity, active, image_url, variants")
      .in("id", productIds)
      .eq("active", true);

    if (productsErr || !products) {
      throw new Error(`Unable to load products: ${productsErr?.message ?? "unknown"}`);
    }

    const productMap = new Map(products.map((p) => [p.id, p]));
    let subtotalNgn = 0;
    const orderItems: Array<{
      product_id: string;
      variant_id: string | null;
      variant_label: string | null;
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

      const variants = Array.isArray(product.variants) ? product.variants : [];
      let selectedVariant: Record<string, unknown> | null = null;
      if (item.variantId) {
        selectedVariant =
          variants.find((v: Record<string, unknown>) => String(v.id) === String(item.variantId)) ??
          null;
        if (!selectedVariant) {
          return new Response(
            JSON.stringify({ error: `Selected option for ${product.title} is unavailable.` }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
          );
        }
      }

      const availableStock = selectedVariant
        ? Number(selectedVariant.stockQuantity ?? 0)
        : Number(product.stock_quantity);
      if (availableStock < qty) {
        return new Response(
          JSON.stringify({ error: `Insufficient stock for ${product.title}.` }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      const variantDelta = selectedVariant ? Number(selectedVariant.priceDeltaNgn ?? 0) : 0;
      const unitPriceNgn = Math.max(0, Number(product.price_ngn) + variantDelta);
      const lineTotalNgn = unitPriceNgn * qty;
      subtotalNgn += lineTotalNgn;

      orderItems.push({
        product_id: product.id,
        variant_id: selectedVariant ? String(selectedVariant.id) : null,
        variant_label: selectedVariant ? String(selectedVariant.label) : null,
        product_title: product.title,
        product_sku: selectedVariant?.skuSuffix
          ? `${product.sku}-${String(selectedVariant.skuSuffix)}`
          : product.sku,
        image_url: product.image_url ?? "",
        unit_price_ngn: unitPriceNgn,
        quantity: qty,
        line_total_ngn: lineTotalNgn,
      });
    }

    // Server-side promo code validation
    let discountCode: string | null = null;
    let discountNgn = 0;
    if (body.promoCode?.trim()) {
      const { data: promoResult } = await supabase.rpc("validate_promo_code", {
        p_code: body.promoCode.trim(),
        p_subtotal_ngn: subtotalNgn,
      });
      if (promoResult?.valid) {
        discountCode = String(promoResult.code);
        discountNgn = Math.max(0, Number(promoResult.discount_ngn ?? 0));
      } else {
        return new Response(
          JSON.stringify({ error: promoResult?.error ?? "Invalid promo code." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    // Shipping zone override lookup (LGA match -> State match -> country base fee)
    const { data: zones } = await supabase
      .from("shipping_zone_rates")
      .select("*")
      .eq("country_code", country.iso_code)
      .eq("active", true);

    let zoneFee = Number(country.base_fee_ngn);
    if (zones?.length) {
      const lgaMatch = zones.find(
        (z) =>
          z.state_region.toLowerCase() === body.stateRegion.trim().toLowerCase() &&
          z.lga_district &&
          body.lgaDistrict &&
          z.lga_district.toLowerCase() === body.lgaDistrict.trim().toLowerCase(),
      );
      const stateMatch = zones.find(
        (z) =>
          z.state_region.toLowerCase() === body.stateRegion.trim().toLowerCase() &&
          !z.lga_district,
      );
      if (lgaMatch) zoneFee = Number(lgaMatch.fee_ngn);
      else if (stateMatch) zoneFee = Number(stateMatch.fee_ngn);
    }

    const discountedSubtotal = Math.max(0, subtotalNgn - discountNgn);
    const freeThreshold = Number(safeSettings.free_shipping_threshold_ngn ?? 0);
    const qualifiesFreeShipping =
      country.iso_code === "NG" && freeThreshold > 0 && discountedSubtotal >= freeThreshold;
    const shippingFeeNgn = qualifiesFreeShipping ? 0 : zoneFee;

    const vatPercent = Math.max(0, Number(safeSettings.vat_percent ?? 0));
    const taxNgn = vatPercent > 0 ? Math.round(discountedSubtotal * (vatPercent / 100)) : 0;
    const totalNgn = discountedSubtotal + shippingFeeNgn + taxNgn;

    const currencyPaid: "NGN" | "GHS" = body.currency === "GHS" ? "GHS" : "NGN";
    const rawRate = Number(safeSettings.ngn_to_ghs_rate);
    const exchangeRate =
      currencyPaid === "GHS"
        ? Number.isFinite(rawRate) && rawRate > 0
          ? rawRate
          : 0.0098
        : 1;
    const totalCharged =
      currencyPaid === "GHS" ? Math.round(totalNgn * exchangeRate * 100) / 100 : Math.round(totalNgn);

    if (paymentMethod === "flutterwave" && totalCharged <= 0) {
      return new Response(JSON.stringify({ error: "Order total must be greater than zero." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const randomSuffix = crypto.randomUUID().slice(0, 6).toUpperCase();
    const orderRef = `CE-${randomSuffix}`;
    const txRef = `CLASSYNT-${orderRef}-${Date.now()}`;

    const { data: createdOrder, error: orderErr } = await supabase
      .from("orders")
      .insert({
        order_ref: orderRef,
        customer_id: verifiedCustomerId,
        customer_name: cleanName,
        customer_email: cleanEmail,
        customer_phone: cleanPhone,
        recipient_name: body.recipientName?.trim().slice(0, 120) || null,
        country_code: country.iso_code,
        state_region: cleanRegion,
        lga_district: body.lgaDistrict?.trim().slice(0, 80) || null,
        digital_address: body.digitalAddress?.trim().toUpperCase().slice(0, 40) || null,
        postal_code: body.postalCode?.trim().slice(0, 20) || null,
        delivery_address: cleanAddress,
        landmark: body.landmark?.trim().slice(0, 200) || null,
        delivery_notes: body.deliveryNotes?.trim().slice(0, 500) || null,
        currency_paid: currencyPaid,
        exchange_rate_used: exchangeRate,
        subtotal_ngn: subtotalNgn,
        discount_code: discountCode,
        discount_ngn: discountNgn,
        shipping_fee_ngn: shippingFeeNgn,
        tax_ngn: taxNgn,
        total_ngn: totalNgn,
        total_charged: totalCharged,
        payment_method: paymentMethod,
        payment_status: "pending",
        fulfillment_status: "awaiting_payment",
        refund_status: "none",
        refund_amount_ngn: 0,
        flw_tx_ref: txRef,
        carrier_name: country.carrier_name,
      })
      .select()
      .single();

    if (orderErr || !createdOrder) {
      throw new Error(`Could not create order record: ${orderErr?.message ?? "unknown"}`);
    }

    const { error: itemsErr } = await supabase.from("order_items").insert(
      orderItems.map((line) => ({
        ...line,
        order_id: createdOrder.id,
      })),
    );
    if (itemsErr) {
      await supabase.from("orders").delete().eq("id", createdOrder.id);
      throw new Error(`Could not record order items: ${itemsErr.message}`);
    }

    // If bank transfer, return confirmation details directly (staff verifies & marks paid)
    if (paymentMethod === "bank_transfer") {
      return new Response(
        JSON.stringify({
          mode: "bank_transfer",
          orderRef,
          txRef,
          currency: currencyPaid,
          amount: totalCharged,
          orderId: createdOrder.id,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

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
          title: safeSettings.brand_name || "Classynt Energy",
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
      await supabase.from("orders").delete().eq("id", createdOrder.id);
      throw new Error(flwData?.message ?? "Flutterwave initialization failed.");
    }

    return new Response(
      JSON.stringify({
        mode: "live",
        orderRef,
        txRef,
        currency: currencyPaid,
        amount: totalCharged,
        paymentLink: flwData.data.link,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("create-flutterwave-checkout error:", err);
    return new Response(
      JSON.stringify({ error: "Unable to start checkout right now. Please try again." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
