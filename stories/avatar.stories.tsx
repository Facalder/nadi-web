import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount
} from '@/components/ui/avatar'

export const UkuranDanGrup = () => {
  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6">
      <div className="flex items-center gap-4">
        <Avatar size="sm">
          <AvatarFallback>RD</AvatarFallback>
          <AvatarBadge />
        </Avatar>
        <Avatar size="default">
          <AvatarFallback>AN</AvatarFallback>
          <AvatarBadge />
        </Avatar>
        <Avatar size="lg">
          <AvatarFallback>MS</AvatarFallback>
          <AvatarBadge />
        </Avatar>
      </div>

      <AvatarGroup>
        <Avatar>
          <AvatarFallback>RD</AvatarFallback>
        </Avatar>
        <Avatar>
          <AvatarFallback>AN</AvatarFallback>
        </Avatar>
        <Avatar>
          <AvatarFallback>MS</AvatarFallback>
        </Avatar>
        <AvatarGroupCount>+4</AvatarGroupCount>
      </AvatarGroup>
    </div>
  )
}
