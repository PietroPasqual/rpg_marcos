import { useEffect, useState, type ReactNode } from 'react'

interface ConfirmButtonProps {
  onConfirm: () => void
  children: ReactNode
  confirmLabel?: string
  className?: string
  title?: string
}

/**
 * Botão de confirmação em 2 passos (inspirado no RelayPulse) que substitui `window.confirm`.
 */
export function ConfirmButton({
  onConfirm,
  children,
  confirmLabel = 'Confirmar?',
  className = 'btn btn-sm btn-danger',
  title,
}: ConfirmButtonProps) {
  const [armed, setArmed] = useState(false)

  useEffect(() => {
    if (!armed) return
    const timer = window.setTimeout(() => setArmed(false), 4000)
    return () => window.clearTimeout(timer)
  }, [armed])

  return (
    <button
      type="button"
      className={`${className} ${armed ? 'is-armed' : ''}`}
      title={armed ? 'Clique novamente para confirmar' : title}
      onClick={() => {
        if (armed) {
          setArmed(false)
          onConfirm()
        } else {
          setArmed(true)
        }
      }}
      onBlur={() => setArmed(false)}
    >
      {armed ? confirmLabel : children}
    </button>
  )
}
