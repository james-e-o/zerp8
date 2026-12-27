import { redirect } from "next/navigation";
import { getBranchModuleAccessServer } from "@/lib/module-access-server";
import SalesLayoutClient from "./salesLayoutClient";

export default async function SalesLayout({ params, children }) {
  const { companyId, branchId } = await params;

  if (!companyId || !branchId) redirect("/dashboard");

  // What can THIS branch do in Sales?
  //   "full"      -> normal use (reason "grace" = the plan ended and the grace days are running)
  //   "read_only" -> view only; the module shell shows ONE banner with the reason
  //   "none"      -> never had the module here
  const access = await getBranchModuleAccessServer(companyId, branchId, "sales");

  if (access.level === "none") {
    redirect(`/dashboard/company/${companyId}/branches/${branchId}/unauthorized?module=sales`);
  }

  const navigationItems = [
    { key: 'overview', label: 'Overview', icon: 'Home', path: '' },
    { key: 'customers', label: 'Customers', icon: 'Users', path: '/customers' },
    { key: 'quotations', label: 'Quotations', icon: 'FileText', path: '/quotations' },
    { key: 'promotions', label: 'Promotions', icon: 'Tags', path: '/promotions' },
    { key: 'orders', label: 'Orders', icon: 'ShoppingCart', path: '/orders' },
    { key: 'deliveries', label: 'Deliveries', icon: 'Truck', path: '/deliveries' },
    { key: 'invoices', label: 'Invoices', icon: 'Receipt', path: '/invoices' },
    { key: 'returns', label: 'Returns', icon: 'Undo2', path: '/returns' },
    { key: 'pos', label: 'POS', icon: 'CreditCard', path: '/pos' },
    { key: 'channels', label: 'Channels', icon: 'Store', path: '/channels' },
    { key: 'settings', label: 'Settings', icon: 'Settings2', path: '/settings' },
  ];

  return (
    <SalesLayoutClient
      params={params}
      title="Sales"
      items={navigationItems}
      basePath={`/dashboard/company/${companyId}/branches/${branchId}/modules/sales`}
      access={access}
    >
      {children}
    </SalesLayoutClient>
  );
}
