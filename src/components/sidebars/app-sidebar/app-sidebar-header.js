
import Image from "next/image";
import Link from "next/link";
import { SidebarHeader } from "@/components/ui/sidebar";
import { useSidebar } from "@/components/ui/sidebar";


export function AppSidebarHeader({...props }) {
    const { isMobile,open, state, openMobile, setOpenMobile } = useSidebar()
  return (
    <SidebarHeader className={'bg-white '} {...props} >
        <Link href="/" aria-label="wipify home" className="flex w-full items-end justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-core">
          <div className="flex size-7 justify-center">
            <Image className="size-7 object-contain" src="/wiplee-logo.png" alt="" width={38} height={38} priority />
          </div>
          <p className="relative left-0.5 font-Inter text-lg font-extrabold text-neutral-700">{open ? "wipify" : ""}</p>
        </Link>
    </SidebarHeader>
  )
}
