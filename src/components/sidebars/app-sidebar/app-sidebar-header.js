
import Image from "next/image";
import { SidebarHeader } from "@/components/ui/sidebar";
import { useSidebar } from "@/components/ui/sidebar";


export function AppSidebarHeader({...props }) {
    const { isMobile,open, state, openMobile, setOpenMobile } = useSidebar()
  return (
    <SidebarHeader className={'bg-white '} {...props} >
        <div className="flex justify-center items-end w-full ">
            <div className="flex pt-0 md:pt-0 size-7 justify-center">
                <Image className="w-7/8 scale-75 font-bold " src="/wiplee-logo.png" alt="wipify" width={200} height={200} priority />
            </div>
            <p className=" relative font-Inter top left-0.5 text-neutral-700 text-lg font-extrabold">{open?'wipify':''}</p>
        </div>
    </SidebarHeader>
  )
}
