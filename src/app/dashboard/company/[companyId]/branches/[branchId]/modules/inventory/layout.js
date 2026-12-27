import { redirect } from "next/navigation";
import { getBranchModuleAccessServer } from "@/lib/module-access-server";
import { createSupabaseServerClient } from "@/config/supabaseServer";
import InventoryLayoutClient from "./inventoryLayoutClient";

export default async function InventoryLayout({ params, children }) {
  const { companyId, branchId } = await params;

  if (!companyId || !branchId) redirect("/dashboard");

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: branchData } = await supabase
    .from("branches")
    .select("*, branch_info(*)")
    .eq("id", branchId)
    .maybeSingle();

  const { data: companyData } = await supabase
    .from("companies")
    .select("id, name, slug, owner")
    .eq("id", companyId)
    .single();

  // What can THIS branch do in Inventory?
  //   "full"      -> normal use (reason "grace" = the plan ended and the grace days are running)
  //   "read_only" -> view only; the module shell shows ONE banner with the reason
  //   "none"      -> never had the module here
  const access = await getBranchModuleAccessServer(companyId, branchId, "inventory");

  if (access.level === "none") {
    redirect(`/dashboard/company/${companyId}/subscriptions`);
  }

  const infoRow = Array.isArray(branchData?.branch_info)
    ? branchData.branch_info[0]
    : branchData?.branch_info;

  const currentBranch = branchData ? {
    ...branchData,
    ...infoRow,
    branch_info: undefined,
  } : null;

  const profile = user ? { email: user.email, id: user.id } : null;

  const navigationItems = [
    { key: 'overview', label: 'Overview', icon: 'Home', path: '' },
    { key: 'receipts', label: 'Receipts', icon: 'PackagePlus', path: '/receipts' },
    { key: 'stock', label: 'Stock', icon: 'Boxes', path: '/stock' },
    { key: 'outgoing', label: 'Outgoing', icon: 'PackageMinus', path: '/outgoing' },
    { key: 'movements', label: 'Movements', icon: 'ArrowLeftRight', path: '/movements' },
    { key: 'adjustments', label: 'Adjustments', icon: 'SlidersHorizontal', path: '/adjustments' },
    { key: 'transfers', label: 'Transfers', icon: 'Truck', path: '/transfers' },
    { key: 'bill-differences', label: 'Bill differences', icon: 'FileDiff', path: '/bill-differences' },
    { key: 'warehouses', label: 'Warehouses', icon: 'Warehouse', path: '/warehouses' },
    { key: 'settings', label: 'Settings', icon: 'Settings2', path: '/settings' },
  ];

  return (
    <InventoryLayoutClient
      params={params}
      title="Inventory"
      items={navigationItems}
      basePath={`/dashboard/company/${companyId}/branches/${branchId}/modules/inventory`}
      profile={profile}
      company={companyData}
      branch={currentBranch}
      access={access}
    >
      {children}
    </InventoryLayoutClient>
  );
}
