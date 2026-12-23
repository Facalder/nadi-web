import { CheckCircleIcon, StorefrontIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemSeparator,
  ItemTitle
} from '@/components/ui/item'

export const DaftarItem = () => {
  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-border bg-card p-4">
      <ItemGroup>
        <Item variant="outline">
          <ItemMedia variant="icon">
            <StorefrontIcon aria-hidden="true" />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>Cabang Bandung Selatan</ItemTitle>
            <ItemDescription>Shift pagi aktif · 114 struk terbit</ItemDescription>
          </ItemContent>
          <ItemActions>
            <Button type="button" size="sm" variant="outline">
              Buka
            </Button>
          </ItemActions>
        </Item>

        <ItemSeparator />

        <Item variant="muted">
          <ItemMedia variant="icon">
            <CheckCircleIcon aria-hidden="true" />
          </ItemMedia>
          <ItemContent>
            <ItemTitle>Cabang Surabaya Timur</ItemTitle>
            <ItemDescription>Rekonsiliasi harian selesai</ItemDescription>
          </ItemContent>
        </Item>
      </ItemGroup>
    </div>
  )
}
