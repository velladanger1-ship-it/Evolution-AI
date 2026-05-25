import React from 'react'
import { createRoot } from 'react-dom/client'
import { CheckCircle, XCircle, Info } from 'lucide-react'

let toastContainer = null
let toastRoot = null

const icons = {
  success: CheckCircle,
  error: XCircle,
  info: Info
}

const colors = {
  success: 'text-green-500',
  error: 'text-red-500',
  info: 'text-accent'
}

export const toast = {
  success: (message) => showToast(message, 'success'),
  error: (message) => showToast(message, 'error'),
  info: (message) => showToast(message, 'info')
}

function showToast(message, type) {
  if (!toastContainer) {
    toastContainer = document.createElement('div')
    toastContainer.className = 'fixed bottom-4 right-4 z-[9999] space-y-2'
    document.body.appendChild(toastContainer)
    toastRoot = createRoot(toastContainer)
  }

  const id = Date.now() + Math.random()
  const Icon = icons[type]
  const color = colors[type]

  const ToastComponent = () => {
    React.useEffect(() => {
      const timer = setTimeout(() => {
        const element = document.getElementById(`toast-${id}`)
        if (element) {
          element.style.opacity = '0'
          element.style.transform = 'translateX(100%)'
          setTimeout(() => {
            if (toastContainer?.children.length === 0) {
              toastRoot?.unmount()
              toastContainer?.remove()
              toastContainer = null
              toastRoot = null
            }
          }, 300)
        }
      }, 4000)
      return () => clearTimeout(timer)
    }, [])

    return (
      <div
        id={`toast-${id}`}
        className="bg-card border border-border rounded-lg p-3 flex items-center gap-3 shadow-lg transition-all duration-300 transform translate-x-0 opacity-100"
        style={{ borderColor: type === 'success' ? '#22c55e' : type === 'error' ? '#ef4444' : '#7c6aff' }}
      >
        <Icon className={`w-4 h-4 ${color}`} />
        <span className="text-sm text-text">{message}</span>
      </div>
    )
  }

  toastRoot.render(<ToastComponent />)
}
