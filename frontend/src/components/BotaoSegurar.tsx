import { useCallback, useEffect, useRef, useState } from 'react'
import { semMovimento } from '../comum'

export function BotaoSegurar({ rotulo, rotuloSegurando, aoConfirmar }: {
  rotulo: string
  rotuloSegurando: string
  aoConfirmar: () => void
}) {
  const [segurando, setSegurando] = useState(false)
  const [progresso, setProgresso] = useState(0)
  const inicio = useRef<number | null>(null)
  const quadro = useRef<number>(0)
  const DURACAO = 900

  const cancelar = useCallback(() => {
    cancelAnimationFrame(quadro.current)
    inicio.current = null
    setSegurando(false)
    setProgresso(0)
  }, [])

  const comecar = useCallback(() => {
    if (semMovimento()) {
      aoConfirmar()
      return
    }
    setSegurando(true)
    inicio.current = performance.now()
    const passo = (agora: number) => {
      const fracao = Math.min(1, (agora - (inicio.current ?? agora)) / DURACAO)
      setProgresso(fracao)
      if (fracao >= 1) {
        cancelar()
        aoConfirmar()
      } else {
        quadro.current = requestAnimationFrame(passo)
      }
    }
    quadro.current = requestAnimationFrame(passo)
  }, [aoConfirmar, cancelar])

  useEffect(() => () => cancelAnimationFrame(quadro.current), [])

  return (
    <button
      type="button"
      className={segurando ? 'btn-segurar segurando' : 'btn-segurar'}
      style={{ '--segurar': progresso } as React.CSSProperties}
      title="Segure para confirmar"
      onPointerDown={comecar}
      onPointerUp={cancelar}
      onPointerLeave={cancelar}
      onPointerCancel={cancelar}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) comecar()
      }}
      onKeyUp={cancelar}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="progresso" aria-hidden="true" />
      <span className="rotulo-btn">{segurando ? rotuloSegurando : rotulo}</span>
    </button>
  )
}
