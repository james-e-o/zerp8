import "./globals.css";
import { Toaster } from "@/components/ui/sonner"
import ThemeProvider from "@/components/theme-provider"
import { AuthProvider } from "@/components/AuthProvider"

export const metadata = {
  title: "wipify | Connected business operations",
  description:
    "Connect products, purchasing, inventory, and sales in one business operations platform built for growing, multi-branch businesses.",
  icons: {
    icon: {
      url: "/wiplee-logo.svg",
      type: "image/svg+xml",
      sizes: "any",
    },
  },
  openGraph: {
    title: "wipify | Connected business operations",
    description:
      "Bring products, purchasing, inventory, and sales together in one platform.",
    siteName: "wipify",
    type: "website",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`font-Inter h-svh w-full overflow-hidden antialiased dark:bg-navy`}
      >
        <AuthProvider>
          <ThemeProvider>
            <Toaster richColors position="top-right"  />
            {children}
          </ThemeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
