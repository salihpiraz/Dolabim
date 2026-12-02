import React, { useEffect } from 'react'
import { NavProvider, useNav } from './context/NavContext'
import BottomNav from './components/BottomNav'
import WardrobeScreen from './screens/WardrobeScreen'
import AddClothingScreen from './screens/AddClothingScreen'
import OutfitScreen from './screens/OutfitScreen'
import { getCachedWeather } from './utils/weatherService'
import { checkAndTriggerScheduledReminder } from './utils/notificationService'
import { initNativeUI } from './utils/platformBridge'

function AppContent() {
  const { tab } = useNav()

  useEffect(() => {
    initNativeUI()
    const runCheck = () => {
      checkAndTriggerScheduledReminder(getCachedWeather()).catch(() => {})
    }
    runCheck()
    const timer = setInterval(runCheck, 60000)
    return () => clearInterval(timer)
  }, [])

  return (
    /* Dış arka plan: #050507, uygulama çerçevesi: max-w-md */
    <div
      className="relative flex flex-col w-full max-w-md"
      style={{
        minHeight: '100dvh',
        background: '#09090B',
        borderLeft:  '1px solid #27272A',
        borderRight: '1px solid #27272A',
      }}
    >
      {/* İçerik alanı — floating nav + iOS safe area yüksekliği kadar padding */}
      <main className="flex-1 overflow-hidden" style={{ paddingBottom: 'calc(96px + env(safe-area-inset-bottom))' }}>
        {tab === 'wardrobe' && <WardrobeScreen />}
        {tab === 'add'      && <AddClothingScreen />}
        {tab === 'outfit'   && <OutfitScreen />}
      </main>

      <BottomNav />
    </div>
  )
}

export default function App() {
  return (
    <NavProvider>
      <AppContent />
    </NavProvider>
  )
}
