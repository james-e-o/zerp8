"use client"

import Image from "next/image"
import { useSidebar } from "@/components/ui/sidebar"

export default function PoweredBy() {
  const { open } = useSidebar()

  return (
    <div className="flex w-full items-center justify-center pt-4">
      {open ? (
        <p className="flex items-center gap-0.5 text-xs text-muted-foreground">
          Powered by <Image src="/wiplee-logo.png" alt="" width={38} height={38} className="size-3 ml-1 object-contain" /> <span className="font-semibold tracking-wide relative -left-px -top-px text-core">ipify</span>
        </p>
      ) : (
        <Image src="/wiplee-logo.png" alt="wipify" width={38} height={38} className="size-3 object-contain" />
      )}
    </div>
  )
}
