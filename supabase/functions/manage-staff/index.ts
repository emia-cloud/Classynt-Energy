// Supabase Edge Function: manage-staff
// Lets active ADMINS list, invite/create, update role, and activate/deactivate staff
// directly from the Staff Portal using SUPABASE_SERVICE_ROLE_KEY on the server.
// Keep "Verify JWT" ON (caller must pass a valid admin user JWT).

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const allowedOrigin = Deno.env.get("STORE_SITE_URL") ?? "*";
const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const authHeader = req.headers.get("Authorization") ?? "";

    if (!authHeader.startsWith("Bearer ")) {
      return json({ error: "Unauthorized" }, 401);
    }

    // Verify caller identity using their JWT
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return json({ error: "Invalid session" }, 401);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    // Check caller is an active staff member
    const { data: callerProfile, error: callerErr } = await adminClient
      .from("staff_profiles")
      .select("id, role, active")
      .eq("id", userData.user.id)
      .eq("active", true)
      .maybeSingle();

    if (callerErr || !callerProfile) {
      return json({ error: "Forbidden: active staff account required." }, 403);
    }

    const body = (await req.json()) as {
      action: "list" | "create" | "update";
      email?: string;
      fullName?: string;
      role?: "admin" | "staff";
      password?: string;
      staffId?: string;
      active?: boolean;
    };

    if (body.action === "list") {
      const { data: rows, error } = await adminClient
        .from("staff_profiles")
        .select("id, email, full_name, role, active, created_at")
        .order("created_at", { ascending: true });
      if (error) return json({ error: error.message }, 500);
      return json({ staff: rows ?? [] });
    }

    // Only admins can add or modify staff
    if (callerProfile.role !== "admin") {
      return json({ error: "Forbidden: only admins can manage staff accounts." }, 403);
    }

    if (body.action === "create") {
      const email = String(body.email ?? "").trim().toLowerCase();
      const fullName = String(body.fullName ?? "").trim();
      const role = body.role === "admin" ? "admin" : "staff";
      const password = body.password?.trim();

      if (!email || !fullName) {
        return json({ error: "Email and full name are required." }, 400);
      }

      let userId: string;
      if (password && password.length >= 6) {
        const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { full_name: fullName },
        });
        if (createErr || !created.user) {
          return json({ error: createErr?.message ?? "Could not create auth user." }, 400);
        }
        userId = created.user.id;
      } else {
        const { data: invited, error: invErr } = await adminClient.auth.admin.inviteUserByEmail(
          email,
          {
            data: { full_name: fullName },
            redirectTo: `${Deno.env.get("STORE_SITE_URL") ?? ""}/admin`,
          },
        );
        if (invErr || !invited.user) {
          return json({ error: invErr?.message ?? "Could not invite user." }, 400);
        }
        userId = invited.user.id;
      }

      const { error: profileErr } = await adminClient.from("staff_profiles").upsert({
        id: userId,
        email,
        full_name: fullName,
        role,
        active: true,
      });
      if (profileErr) return json({ error: profileErr.message }, 500);

      return json({ ok: true, id: userId });
    }

    if (body.action === "update") {
      const staffId = String(body.staffId ?? "").trim();
      if (!staffId) return json({ error: "staffId is required." }, 400);
      if (staffId === userData.user.id && body.active === false) {
        return json({ error: "You cannot deactivate your own account." }, 400);
      }

      const patch: Record<string, unknown> = {};
      if (body.role === "admin" || body.role === "staff") patch.role = body.role;
      if (typeof body.active === "boolean") patch.active = body.active;
      if (typeof body.fullName === "string" && body.fullName.trim()) {
        patch.full_name = body.fullName.trim();
      }

      const { error: updErr } = await adminClient
        .from("staff_profiles")
        .update(patch)
        .eq("id", staffId);
      if (updErr) return json({ error: updErr.message }, 500);
      return json({ ok: true });
    }

    return json({ error: "Invalid action." }, 400);
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Server error" }, 500);
  }
});
