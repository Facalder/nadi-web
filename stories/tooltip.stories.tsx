import { InfoIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

export const PetunjukAlat = () => {
  return (
    <TooltipProvider>
      <div className="mx-auto flex max-w-sm justify-center py-8">
        <Tooltip>
          <TooltipTrigger render={<Button variant="outline" size="lg" />}>
            <InfoIcon data-icon="inline-start" aria-hidden="true" />
            <span>Arahkan atau Fokus</span>
          </TooltipTrigger>
          <TooltipContent>Menghitung ulang stok aman berdasarkan penjualan 14 hari.</TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  )
}
