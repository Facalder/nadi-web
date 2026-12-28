import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import type { ChatCommand } from '../lib/chat-commands'

export function ChatCommandMenu({
  commands,
  onPick
}: {
  commands: readonly ChatCommand[]
  onPick: (command: ChatCommand) => void
}) {
  if (commands.length === 0) return null
  return (
    <Card className="max-h-56 gap-0 overflow-y-auto p-1">
      <ul aria-label="Perintah cepat">
        {commands.map((command) => (
          <li key={command.name}>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onPick(command)}
              className="h-auto min-h-9 w-full justify-start gap-2 px-2 py-1.5 text-left whitespace-normal"
            >
              <span className="shrink-0 text-sm font-medium text-foreground">/{command.name}</span>
              <span className="min-w-0 text-xs font-normal text-muted-foreground">
                {command.label}
              </span>
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  )
}
