import { useEffect, useState } from 'react'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function InstallApp() {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [dismissed, setDismissed] = useState(() => sessionStorage.getItem('install-dismissed') === '1')
  const standalone = window.matchMedia('(display-mode: standalone)').matches

  useEffect(() => {
    const handler = (e: Event) => { e.preventDefault(); setPromptEvent(e as BeforeInstallPromptEvent) }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  if (standalone || dismissed || !promptEvent) return null

  return (
    <div className="fixed right-4 bottom-4 z-40 flex items-center gap-2 rounded-full bg-[#0E5A7A] py-2 pr-2 pl-4 text-white shadow-lg">
      <button type="button" className="font-semibold" onClick={async () => {
        await promptEvent.prompt()
        const choice = await promptEvent.userChoice
        if (choice.outcome === 'accepted') setPromptEvent(null)
      }}>📲 Installa app</button>
      <button type="button" aria-label="Chiudi" className="rounded-full bg-white/20 px-2 py-1" onClick={() => { sessionStorage.setItem('install-dismissed', '1'); setDismissed(true) }}>✕</button>
    </div>
  )
}
