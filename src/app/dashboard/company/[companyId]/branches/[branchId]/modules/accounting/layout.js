import { redirect } from "next/navigation";
import { getBranchModuleAccessServer } from "@/lib/module-access-server";
import AccountingLayoutClient from "./accountingLayoutClient";

export default async function AccountingLayout({ params, children }) {
  const { companyId, branchId } = await params;

  if (!companyId || !branchId) redirect("/dashboard");

  // What can THIS branch do in Accounting?
  //   "full"      -> normal use (reason "grace" = the plan ended and the grace days are running)
  //   "read_only" -> view only; the module shell shows ONE banner with the reason
  //   "none"      -> never had the module here
  const access = await getBranchModuleAccessServer(companyId, branchId, "accounting");

  if (access.level === "none") {
    redirect(`/dashboard/company/${companyId}/subscriptions`);
  }

  const navigationItems = [
    { key: "overview", label: "Overview", icon: "Home", path: "" },
    { key: "general", label: "General", icon: "FileText", path: "/general" },
    { key: "receivables", label: "Receivables", icon: "Users", path: "/receivables" },
    { key: "payables", label: "Payables", icon: "Receipt", path: "/payables" },
    { key: "income-expenses", label: "Income & Expenses", icon: "BadgeDollarSign", path: "/income-expenses" },
    { key: "cash-and-bank", label: "Cash & Bank", icon: "CreditCard", path: "/cash-and-bank" },
    { key: "inventory", label: "Inventory Tracking", icon: "Package", path: "/inventory" },
    { key: "assets", label: "Assets", icon: "Building2", path: "/assets" },
    { key: "budgeting", label: "Budgeting", icon: "LayoutTemplate", path: "/budgeting" },
    { key: "taxation", label: "Taxation", icon: "BadgeDollarSign", path: "/taxation" },
    { key: "reports", label: "Reports", icon: "BarChart3", path: "/reports" },
    { key: "settings", label: "Settings", icon: "Settings", path: "/settings" },
  ];

  return (
    <AccountingLayoutClient
      params={params}
      title="Accounting"
      items={navigationItems}
      basePath={`/dashboard/company/${companyId}/branches/${branchId}/modules/accounting`}
      access={access}
    >
      {children}
    </AccountingLayoutClient>
  );
}
