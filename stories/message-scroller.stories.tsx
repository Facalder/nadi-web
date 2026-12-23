import { Bubble, BubbleContent } from '@/components/ui/bubble'
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport
} from '@/components/ui/message-scroller'

const LOG_PESAN = Array.from({ length: 8 }, (_, index) => ({
  id: `msg-${index + 1}`,
  text: `Pembaruan status transaksi batch #${index + 1} tersimpan di cabang pusat.`
}))

export const GulirPesan = () => {
  return (
    <div className="mx-auto h-64 max-w-md rounded-2xl border border-border bg-card p-4">
      <MessageScrollerProvider>
        <MessageScroller>
          <MessageScrollerViewport>
            <MessageScrollerContent>
              {LOG_PESAN.map((item) => (
                <MessageScrollerItem key={item.id}>
                  <Bubble variant="secondary">
                    <BubbleContent>{item.text}</BubbleContent>
                  </Bubble>
                </MessageScrollerItem>
              ))}
            </MessageScrollerContent>
          </MessageScrollerViewport>
          <MessageScrollerButton direction="end" />
        </MessageScroller>
      </MessageScrollerProvider>
    </div>
  )
}
