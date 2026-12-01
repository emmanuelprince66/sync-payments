import { useId, useState } from 'react'
import { Download, QrCode } from 'lucide-react'
import { toast } from 'sonner'
import { KitModal } from '@/components/ui/KitExtras'
import { KitButton } from '@/components/ui/PaymentKit'
import type { AccountCardData } from './AccountCard'
import { PayTransferCard } from '@/features/terminals/components/PayTransferCard'

export function AccountPaymentStickerModal({ open, onClose, account }: { open: boolean; onClose: () => void; account: AccountCardData | null }) {
  const [downloading, setDownloading] = useState(false)
  const elementId = `account-payment-sticker-${useId().replace(/[^a-zA-Z0-9]/g, '')}`

  const download = async () => {
    const element = document.getElementById(elementId)
    if (!element) {
      toast.error('Could not find the payment sticker to download.')
      return
    }

    setDownloading(true)
    try {
      await Promise.all(Array.from(element.querySelectorAll('img')).map(image => image.complete
        ? Promise.resolve()
        : new Promise<void>((resolve, reject) => {
          image.onload = () => resolve()
          image.onerror = () => reject(new Error('A payment sticker image could not be loaded.'))
        })))
      const html2canvas = (await import('html2canvas-pro')).default
      const canvas = await html2canvas(element, {
        scale: 3,
        backgroundColor: '#ffffff',
        logging: false,
        useCORS: true,
        windowWidth: Math.max(element.scrollWidth, 800),
        windowHeight: Math.max(element.scrollHeight, 800),
      })
      const accountSlug = (account?.accountName || 'business').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '')
      const link = document.createElement('a')
      link.href = canvas.toDataURL('image/png')
      link.download = `${accountSlug || 'business'}_payment_sticker.png`
      link.click()
    } catch (failure) {
      toast.error(failure instanceof Error ? failure.message : 'Could not download the payment sticker. Please try again.')
    } finally {
      setDownloading(false)
    }
  }

  return <KitModal
    open={open}
    onClose={onClose}
    title="Download payment sticker"
    description="Save or print this PNG with your collection account details."
    icon={<QrCode size={16}/>}
    panelClassName="max-w-[643px]"
    bodyClassName="p-4 sm:p-6"
    footer={<><KitButton variant="secondary" onClick={onClose}>Close</KitButton><KitButton onClick={() => void download()} loading={downloading} disabled={!account?.accountNumber}><Download size={14}/>Download PNG</KitButton></>}
  >
    <PayTransferCard
      id={elementId}
      bankName={account?.bankName ?? ''}
      accountNumber={account?.accountNumber ?? ''}
      accountName={account?.accountName ?? ''}
      loading={!account}
    />
  </KitModal>
}
