import { redirect } from "next/navigation";
import { getBranchModuleAccessServer } from "@/lib/module-access-server";
import ProcurementLayoutClient from "./procurementLayoutClient";

export default async function ProcurementLayout({ params, children }) {
  const { companyId, branchId } = await params;

  if (!companyId || !branchId) redirect("/dashboard");

  // What can THIS branch do in Procurement?
  //   "full"      -> normal use (reason "grace" = the plan ended and the grace days are running)
  //   "read_only" -> view only; the module shell shows ONE banner with the reason
  //   "none"      -> never had the module here
  const access = await getBranchModuleAccessServer(companyId, branchId, "procurement");

  if (access.level === "none") {
    redirect(`/dashboard/company/${companyId}/subscriptions`);
  }

  const navigationItems = [
    { key: 'overview', label: 'Overview', icon: 'Home', path: '' },
    { key: 'suppliers', label: 'Suppliers', icon: 'Users', path: '/suppliers' },
    { key: 'orders', label: 'Orders', icon: 'FileText', path: '/orders' },
    { key: 'receipts', label: 'Receipts', icon: 'PackageCheck', path: '/receipts' },
    { key: 'bills', label: 'Bills', icon: 'Receipt', path: '/bills' },
    { key: 'returns', label: 'Returns', icon: 'Undo2', path: '/returns' },
    { key: 'rfqs', label: 'RFQs', icon: 'ClipboardList', path: '/rfqs' },
    { key: 'settings', label: 'Settings', icon: 'Settings2', path: '/settings' },
  ];

  return (
    <ProcurementLayoutClient
      params={params}
      title="Procurement"
      items={navigationItems}
      basePath={`/dashboard/company/${companyId}/branches/${branchId}/modules/procurement`}
      access={access}
    >
      {children}
    </ProcurementLayoutClient>
  );
}
