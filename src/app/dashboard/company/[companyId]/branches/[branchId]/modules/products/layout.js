import { redirect } from "next/navigation";
import { getBranchModuleAccessServer } from "@/lib/module-access-server";
import ProductsLayoutClient from "./productsLayoutClient";

export default async function ProductsLayout({ params, children }) {
  const { companyId, branchId } = await params;

  if (!companyId || !branchId) redirect("/dashboard");

  // What can THIS branch do in Products?
  //   "full"      -> normal use (reason "grace" = the plan ended and the grace days are running)
  //   "read_only" -> view only; the module shell shows ONE banner with the reason
  //   "none"      -> never had the module here
  const access = await getBranchModuleAccessServer(companyId, branchId, "products");

  if (access.level === "none") {
    redirect(`/dashboard/company/${companyId}/branches/${branchId}/module-unauthorized?module=products`);
  }

  const navigationItems = [
    { label: "Overview", path: "", icon: "Home" },
    { label: "All Products", path: "/all-products", icon: "PackageSearch" },
    { label: "Create Product", path: "/create", icon: "Plus" },
    { label: "Categories", path: "/categories", icon: "FolderTree" },
    { label: "Brands", path: "/brands", icon: "Tags" },
    { label: "Attributes", path: "/attributes", icon: "ListFilter" },
    { label: "Pricing", path: "/pricing", icon: "BadgeDollarSign" },
    { label: "Settings", path: "/settings", icon: "Settings2" },
  ];

  return (
    <ProductsLayoutClient
      params={params}
      title="Products"
      items={navigationItems}
      basePath={`/dashboard/company/${companyId}/branches/${branchId}/modules/products`}
      access={access}
    >
      {children}
    </ProductsLayoutClient>
  );
}
