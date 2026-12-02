import React, { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

export default function Modal({ onClose, children, title }) {
  const overlayRef = useRef(null)

  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', handler)
      document.body.style.overflow = ''
    }
  }, [onClose])

  return createPortal(
    <div
      ref={overlayRef}
      className="modal-backdrop"
      onClick={(e) => { if (e.target === overlayRef.current) onClose() }}
    >
      <div
        className="slide-up w-full max-w-md rounded-t-3xl overflow-y-auto"
        style={{
          background: '#18181B',
          border: '1px solid #27272A',
          borderBottom: 'none',
          maxHeight: '92dvh',
        }}
      >
        {title && (
          <div
            className="flex items-center justify-between px-5 pt-5 pb-3"
            style={{ borderBottom: '1px solid #27272A' }}
          >
            <h2 className="text-lg font-semibold text-white">{title}</h2>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-full text-zinc-400 hover:text-white transition-colors"
              style={{ background: '#27272A' }}
            >
              ✕
            </button>
          </div>
        )}
        <div style={{ paddingBottom: 'max(2rem, calc(env(safe-area-inset-bottom) + 1rem))' }}>{children}</div>
      </div>
    </div>,
    document.body
  )
}
