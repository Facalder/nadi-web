'use client'

import Link from 'next/link'
import { CashRegisterIcon, CookingPotIcon } from '@phosphor-icons/react'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

export function OperationalNav(props: {
  canPos: boolean
  canKitchen: boolean
  isPos: boolean
  isKitchen: boolean
  posHref: string
  kitchenHref: string
}) {
  if (!props.canPos && !props.canKitchen) return null
  const value = props.isKitchen ? 'kitchen' : props.isPos ? 'pos' : null

  return (
    <nav aria-label="Pindah layar operasional" className="shrink-0">
      <Tabs value={value}>
        <TabsList>
          {props.canPos && (
            <TabsTrigger
              value="pos"
              nativeButton={false}
              className="gap-1 px-2 text-xs sm:gap-1.5 sm:px-3 sm:text-sm"
              render={<Link href={props.posHref} aria-current={props.isPos ? 'page' : undefined} />}
            >
              <CashRegisterIcon weight="duotone" aria-hidden="true" />
              <span>Kasir</span>
            </TabsTrigger>
          )}
          {props.canKitchen && (
            <TabsTrigger
              value="kitchen"
              nativeButton={false}
              className="gap-1 px-2 text-xs sm:gap-1.5 sm:px-3 sm:text-sm"
              render={
                <Link
                  href={props.kitchenHref}
                  aria-current={props.isKitchen ? 'page' : undefined}
                />
              }
            >
              <CookingPotIcon weight="duotone" aria-hidden="true" />
              <span>Dapur</span>
            </TabsTrigger>
          )}
        </TabsList>
      </Tabs>
    </nav>
  )
}
