import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const EMAIL_DOMAIN = "shfoodhub.local";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const authHeader = req.headers.get("Authorization");

    // Check if any users exist (bootstrap mode)
    const { count } = await adminClient
      .from("profiles")
      .select("*", { count: "exact", head: true });

    const isBootstrap = count === 0;

    if (!isBootstrap) {
      // Normal mode: require admin auth
      if (!authHeader) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: { user: caller } } = await adminClient.auth.getUser(
        authHeader.replace("Bearer ", "")
      );
      if (!caller) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: roleData } = await adminClient
        .from("user_roles")
        .select("role")
        .eq("user_id", caller.id)
        .single();

      if (!roleData || !["ceo", "general_director"].includes(roleData.role)) {
        return new Response(JSON.stringify({ error: "Forbidden: admin only" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const { login_id, password, name, name_kr, role, hire_date, phone } = await req.json();
    if (!login_id || !password || !name || !name_kr) {
      return new Response(JSON.stringify({ error: "login_id, password, name, name_kr required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (hire_date && (!/^\d{4}-\d{2}-\d{2}$/.test(hire_date) || Number.isNaN(new Date(`${hire_date}T00:00:00Z`).getTime()))) {
      return new Response(JSON.stringify({ error: "입사일 형식이 올바르지 않습니다." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (phone && !/^[0-9+\-()\s]{9,20}$/.test(phone)) {
      return new Response(JSON.stringify({ error: "전화번호 형식이 올바르지 않습니다." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const email = login_id.includes("@") ? login_id : `${login_id}@${EMAIL_DOMAIN}`;

    const { data: newUser, error: createError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name, name_kr, login_id },
    });

    if (createError) {
      return new Response(JSON.stringify({ error: createError.message }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Set role (bootstrap first user as specified role, default ceo)
    const targetRole = role || (isBootstrap ? "ceo" : "staff");
    if (newUser.user) {
      await adminClient
        .from("user_roles")
        .update({ role: targetRole })
        .eq("user_id", newUser.user.id);

      // Only this server-authorized admin flow grants shared company access.
      const { data: profile, error: profileError } = await adminClient
        .from("profiles")
        .select("id")
        .eq("user_id", newUser.user.id)
        .single();
      const profileUpdates: Record<string, string> = {};
      if (hire_date) profileUpdates.hire_date = hire_date;
      if (phone) profileUpdates.phone = phone;
      const profileUpdateError = profile && Object.keys(profileUpdates).length > 0
        ? (await adminClient.from("profiles").update(profileUpdates).eq("id", profile.id)).error
        : null;
      const approvalError = profileError || profileUpdateError || (profile
        ? (await adminClient.from("approved_staff").insert({ profile_id: profile.id })).error
        : new Error("Profile missing"));
      if (approvalError) {
        // Do not leave a partially provisioned employee account behind.
        await adminClient.auth.admin.deleteUser(newUser.user.id);
        return new Response(JSON.stringify({ error: "직원 계정 등록을 완료하지 못했습니다. 다시 시도해주세요." }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    return new Response(JSON.stringify({ success: true, user_id: newUser.user?.id }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
