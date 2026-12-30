"use client"

import Image from "next/image"
import { useSidebar } from "@/components/ui/sidebar"

export default function PoweredBy() {
  const { open } = useSidebar()

  return (
    <div className="flex w-full items-center justify-center pt-4">
      {open ? (
        <p className="text-xs text-muted-foreground">
          Powered by <span className="font-semibold text-core">wipify</span>
        </p>
      ) : (
        <Image src="/wiplee-logo.png" alt="wipify" width={20} height={20} className="size-5 object-contain" />
      )}
    </div>
  )
}
