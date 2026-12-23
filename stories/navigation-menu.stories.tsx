import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger
} from '@/components/ui/navigation-menu'

export const MenuNavigasi = () => {
  return (
    <div className="mx-auto flex w-fit justify-center py-6">
      <NavigationMenu>
        <NavigationMenuList>
          <NavigationMenuItem>
            <NavigationMenuTrigger>Operasional</NavigationMenuTrigger>
            <NavigationMenuContent>
              <div className="grid w-64 gap-1">
                <NavigationMenuLink href="#kasir">Terminal Kasir</NavigationMenuLink>
                <NavigationMenuLink href="#shift">Rekap Shift Harian</NavigationMenuLink>
              </div>
            </NavigationMenuContent>
          </NavigationMenuItem>
          <NavigationMenuItem>
            <NavigationMenuTrigger>Inventaris</NavigationMenuTrigger>
            <NavigationMenuContent>
              <div className="grid w-64 gap-1">
                <NavigationMenuLink href="#stok">Katalog Stok</NavigationMenuLink>
                <NavigationMenuLink href="#po">Persetujuan PO</NavigationMenuLink>
              </div>
            </NavigationMenuContent>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    </div>
  )
}
