import { type ReactNode, useEffect, useState } from 'react'

interface ThreePanelLayoutProps {
  left: ReactNode
  center: ReactNode
  right: ReactNode
  rightLabel?: string
  leftScrollable?: boolean
  rightScrollable?: boolean
}

type DragTarget = 'left' | 'right' | null

export function ThreePanelLayout({
  left,
  center,
  right,
  rightLabel = '操作侧栏',
  leftScrollable = false,
  rightScrollable = true,
}: ThreePanelLayoutProps) {
  const [leftWidth, setLeftWidth] = useState(420)
  const [rightWidth, setRightWidth] = useState(360)
  const [dragTarget, setDragTarget] = useState<DragTarget>(null)
  const [compact, setCompact] = useState(window.innerWidth < 1380)
  const [drawerOpen, setDrawerOpen] = useState(false)

  useEffect(() => {
    const onResize = () => setCompact(window.innerWidth < 1380)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    if (!dragTarget || compact) return

    const onMove = (event: MouseEvent) => {
      if (dragTarget === 'left') {
        setLeftWidth(Math.min(Math.max(event.clientX - 12, 320), 520))
      } else {
        setRightWidth(Math.min(Math.max(window.innerWidth - event.clientX - 12, 300), 440))
      }
    }

    const onUp = () => setDragTarget(null)

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [compact, dragTarget])

  useEffect(() => {
    if (!compact) setDrawerOpen(false)
  }, [compact])

  return (
    <div className="three-panel-layout">
      <section className={leftScrollable ? 'workspace-panel workspace-panel-scroll' : 'workspace-panel'} style={{ width: compact ? '38%' : leftWidth }}>
        {left}
      </section>

      <div
        className={`panel-resizer ${dragTarget === 'left' ? 'active' : ''}`}
        onMouseDown={() => setDragTarget('left')}
      />

      <section className="workspace-panel workspace-panel-center">{center}</section>

      {compact ? (
        <>
          <button className="side-drawer-trigger" onClick={() => setDrawerOpen(true)}>
            展开{rightLabel}
          </button>
          {drawerOpen ? (
            <div className="floating-drawer-backdrop" onClick={() => setDrawerOpen(false)}>
              <aside className="floating-drawer" onClick={(event) => event.stopPropagation()}>
                <div className="floating-drawer-header">
                  <strong>{rightLabel}</strong>
                  <button className="ghost-button" onClick={() => setDrawerOpen(false)}>
                    关闭
                  </button>
                </div>
                <div className="floating-drawer-body">{right}</div>
              </aside>
            </div>
          ) : null}
        </>
      ) : (
        <>
          <div
            className={`panel-resizer ${dragTarget === 'right' ? 'active' : ''}`}
            onMouseDown={() => setDragTarget('right')}
          />
          <section className={rightScrollable ? 'workspace-panel workspace-panel-scroll' : 'workspace-panel'} style={{ width: rightWidth }}>
            {right}
          </section>
        </>
      )}
    </div>
  )
}
