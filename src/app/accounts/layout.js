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
          <Link href="/" aria-label="wipify home" className="inline-flex items-center">
            <Image src="/wiplee-logo.png" alt="" width={38} height={38} priority className="h-8 w-8 object-contain" />
          </Link>
        <ThemeToggle />
        </div>
      </header>
      {children}
    </div>
  )
}

export default AccountLayout
