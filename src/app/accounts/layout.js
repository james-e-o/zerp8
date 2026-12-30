import React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import ThemeToggle from '@/components/theme-toggle'

const AccountLayout = ({children}) => {
  return (
    <div>
      <header className="sticky top-0 z-40 w-full bg-white/80 backdrop-blur-md border-b border-border">
        <div className="flex items-center justify-between px-5 py-3 md:px-10">
          {/* LOGO */}
          <Link href="/" className="font-Inter tracking-tight inline-flex font-Madetommy font-extrabold text-xl md:text-2xl text-neutral-900 items-center gap-2">
          <div className="inline-flex pt-0 md:pt-0 size-8 justify-center">
              <Image className="w-7/8 scale-75 " src="/wiplee-logo.png" alt="wipify" width={200} height={200} priority />
          </div>
          wipify
        </Link>
        <ThemeToggle />
        </div>
      </header>
      {children}
    </div>
  )
}

export default AccountLayout
