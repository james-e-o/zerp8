"use client"

import Image from "next/image"
import { useSidebar } from "@/components/ui/sidebar"

export default function PoweredBy() {
  const { open } = useSidebar()

  return (
    <div className="flex w-full items-center justify-center border-t border-border/60 pt-3">
      {open ? (
        <p className="text-xs text-muted-foreground">
          Powered by <span className="font-semibold text-core">ZERP8</span>
        </p>
      ) : (
        <Image src="/zerp8-logo.png" alt="ZERP8" width={20} height={20} className="size-5 object-contain" />
      )}
    </div>
  )
}
