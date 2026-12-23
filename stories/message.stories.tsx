import { Bubble, BubbleContent } from '@/components/ui/bubble'
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageFooter,
  MessageGroup,
  MessageHeader
} from '@/components/ui/message'

export const PercakapanPersetujuan = () => {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-border bg-card p-4">
      <MessageGroup>
        <Message align="start">
          <MessageAvatar>
            <span className="type-caption px-2">OP</span>
          </MessageAvatar>
          <MessageContent>
            <MessageHeader>Operator Gudang</MessageHeader>
            <Bubble variant="outline">
              <BubbleContent>Usulan PO-2026-0412 menunggu persetujuan manajer.</BubbleContent>
            </Bubble>
            <MessageFooter>14:02 WIB</MessageFooter>
          </MessageContent>
        </Message>

        <Message align="end">
          <MessageAvatar>
            <span className="type-caption px-2">MG</span>
          </MessageAvatar>
          <MessageContent>
            <MessageHeader>Manajer Cabang</MessageHeader>
            <Bubble variant="default" align="end">
              <BubbleContent>Disetujui, silakan teruskan pengiriman besok pagi.</BubbleContent>
            </Bubble>
            <MessageFooter>14:04 WIB</MessageFooter>
          </MessageContent>
        </Message>
      </MessageGroup>
    </div>
  )
}
