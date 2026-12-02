import React from 'react'
import { Shirt, Plus, Sparkles } from 'lucide-react'
import { useNav } from '../context/NavContext'
import { triggerHaptic } from '../utils/platformBridge'

const TABS = [
  { id: 'wardrobe', label: 'Dolabım',  Icon: Shirt    },
  { id: 'add',      label: 'Ekle',     Icon: Plus     },
  { id: 'outfit',   label: 'Kombinle', Icon: Sparkles },
]

export default function BottomNav() {
  const { tab, setTab } = useNav()

  return (
    /* Floating cam efekti — sabit ama ekran alt ortalanmış */
    <div
      className="fixed left-1/2 z-40 safe-bottom-floating"
      style={{ transform: 'translateX(-50%)', width: 'calc(min(100vw, 448px) - 32px)' }}
    >
      <nav
        style={{
          background: 'rgba(24,24,27,0.85)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid #3F3F46',
          borderRadius: '20px',
          boxShadow: '0 8px 32px rgba(0,0,0,0.5), 0 1px 0 rgba(255,255,255,0.04) inset',
        }}
        className="flex justify-around items-center h-16 px-2"
      >
        {TABS.map(({ id, label, Icon }) => {
          const active = tab === id
          const isAdd  = id === 'add'

          return (
            <button
              key={id}
              onClick={() => { triggerHaptic('light'); setTab(id) }}
              className="flex flex-col items-center gap-1 flex-1 py-2 transition-all duration-200"
              style={{ color: active ? '#E4D5B7' : '#52525B' }}
            >
              {isAdd ? (
                /* Ekle butonu — öne çıkan altın pill */
                <div
                  className="flex items-center justify-center rounded-2xl transition-all duration-200"
                  style={{
                    width: 52, height: 36,
                    background: active
                      ? 'linear-gradient(135deg,#E4D5B7,#C8B99A)'
                      : 'linear-gradient(135deg,#2A2724,#1E1C1A)',
                    border: active ? 'none' : '1px solid #3F3F46',
                    boxShadow: active ? '0 4px 16px rgba(228,213,183,0.25)' : 'none',
                  }}
                >
                  <Icon
                    size={20}
                    strokeWidth={2.5}
                    style={{ color: active ? '#09090B' : '#71717A' }}
                  />
                </div>
              ) : (
                <div
                  className="flex items-center justify-center rounded-xl transition-all duration-200"
                  style={{
                    width: 40, height: 32,
                    background: active ? 'rgba(228,213,183,0.1)' : 'transparent',
                  }}
                >
                  <Icon size={20} strokeWidth={active ? 2 : 1.5} />
                </div>
              )}
              <span
                className="text-xs font-medium leading-none transition-all duration-200"
                style={{
                  color: active ? '#E4D5B7' : '#52525B',
                  fontSize: isAdd ? '10px' : '11px',
                }}
              >
                {label}
              </span>
            </button>
          )
        })}
      </nav>
    </div>
  )
}
