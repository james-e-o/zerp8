import { createSupabaseServerClient } from "@/config/supabaseServer";

/**
 * Server-side check via RPC: does this company have FULL access to the module?
 * (Subscription active, module included.) Read-only companies return false here;
 * use getBranchModuleAccessServer when you need to tell the difference.
 * Kept for the places that still use it. Module layouts should use getBranchModuleAccessServer.
 * @param {string} companyId
 * @param {string} moduleKey  - modules.key (e.g. "products")
 */
export async function isModuleEnabledServer(companyId, moduleKey) {
  if (!companyId || !moduleKey) return false;

  try {
    const supabase = await createSupabaseServerClient();

    const { data, error } = await supabase.rpc("has_module_access", {
      p_company_id: companyId,
      p_module_key: moduleKey,
    });

    if (error) {
      console.error("[isModuleEnabledServer] RPC error:", error);
      return false;
    }

    return data === true;
  } catch (err) {
    console.error("[isModuleEnabledServer] unexpected error:", err);
    return false;
  }
}

/**
 * Company-level access LEVEL for a module, via get_module_access_level:
 *   "full" | "read_only" | "none"   (any error resolves to "none")
 * Kept as it was. Module layouts should use getBranchModuleAccessServer, which also
 * knows about the branch and gives the reason.
 * @param {string} companyId
 * @param {string} moduleKey
 * @returns {Promise<"full" | "read_only" | "none">}
 */
export async function getModuleAccessLevelServer(companyId, moduleKey) {
  if (!companyId || !moduleKey) return "none";

  try {
    const supabase = await createSupabaseServerClient();

    const { data, error } = await supabase.rpc("get_module_access_level", {
      p_company: companyId,
      p_module_key: moduleKey,
    });

    if (error) {
      console.error("[getModuleAccessLevelServer] RPC error:", error);
      return "none";
    }

    return data === "full" || data === "read_only" ? data : "none";
  } catch (err) {
    console.error("[getModuleAccessLevelServer] unexpected error:", err);
    return "none";
  }
}

/**
 * What can this BRANCH do in this module? One call for every module layout.
 *
 * Returns { level, reason, graceEndsAt }
 *   level   "full" | "read_only" | "none"
 *   reason  null, "grace", "subscription_expired", "branch_not_covered",
 *           "module_not_covered" or "module_not_in_plan"
 *   graceEndsAt  ISO date while the plan is in its grace days, otherwise null
 *
 * If get_branch_module_access does not exist yet (branch-access-migration.sql not run),
 * it falls back to the company-level level so nothing breaks.
 * @param {string} companyId
 * @param {string} branchId
 * @param {string} moduleKey
 */
export async function getBranchModuleAccessServer(companyId, branchId, moduleKey) {
  if (!branchId || !moduleKey) return { level: "none", reason: null, graceEndsAt: null };

  try {
    const supabase = await createSupabaseServerClient();

    const { data, error } = await supabase.rpc("get_branch_module_access", {
      p_branch: branchId,
      p_module_key: moduleKey,
    });

    if (error || !data) {
      if (error) console.error("[getBranchModuleAccessServer] RPC error:", error);
      const level = await getModuleAccessLevelServer(companyId, moduleKey);
      return { level, reason: null, graceEndsAt: null };
    }

    const level = data.level === "full" || data.level === "read_only" ? data.level : "none";
    return { level, reason: data.reason ?? null, graceEndsAt: data.grace_ends_at ?? null };
  } catch (err) {
    console.error("[getBranchModuleAccessServer] unexpected error:", err);
    return { level: "none", reason: null, graceEndsAt: null };
  }
}