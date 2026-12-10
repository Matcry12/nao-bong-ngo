import { useEffect, useState } from 'react'
import { coach } from '../lib/content.js'

const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false

export default function OfflineBanner() {
  const [offline, setOffline] = useState(isOffline)
  useEffect(() => {
    const on = () => setOffline(false)
    const off = () => setOffline(true)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])
  if (!offline) return null
  return <div className="offline-toast" role="status">{coach.offlineBanner}</div>
}
