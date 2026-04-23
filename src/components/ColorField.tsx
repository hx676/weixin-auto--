import { colord } from 'colord'
import { useEffect, useMemo, useRef, useState } from 'react'
import { HexAlphaColorPicker } from 'react-colorful'

const DEFAULT_SWATCHES = [
  '#ffffff',
  '#f8fafc',
  '#f1f5f9',
  '#e2e8f0',
  '#f5ebe0',
  '#f6ddcc',
  '#f2d7d5',
  '#2f6df6',
  '#22c55e',
  '#ff7a00',
  '#7d4edd',
  '#2d2f36',
  '#6b7280',
  '#0f172a',
]

function toHex8(value: string) {
  const parsed = colord(value)
  if (!parsed.isValid()) return '#ffffffff'
  const rgba = parsed.toRgb()
  return rgbaToHex8(rgba.r, rgba.g, rgba.b, rgba.a)
}

function toColorValue(hex8: string) {
  const parsed = colord(hex8)
  if (!parsed.isValid()) return '#ffffff'
  const rgba = parsed.toRgb()
  if (rgba.a < 1) {
    return `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, ${Number(rgba.a.toFixed(2))})`
  }
  return parsed.toHex()
}

function channelToHex(channel: number) {
  return Math.round(Math.min(Math.max(channel, 0), 255))
    .toString(16)
    .padStart(2, '0')
}

function alphaToHex(alpha: number) {
  return Math.round(Math.min(Math.max(alpha, 0), 1) * 255)
    .toString(16)
    .padStart(2, '0')
}

function rgbaToHex8(r: number, g: number, b: number, a: number) {
  return `#${channelToHex(r)}${channelToHex(g)}${channelToHex(b)}${alphaToHex(a)}`
}

interface ColorFieldProps {
  label: string
  value: string
  options: string[]
  onChange: (value: string) => void
}

export function ColorField({ label, value, options, onChange }: ColorFieldProps) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const [open, setOpen] = useState(false)
  const [draftHex8, setDraftHex8] = useState(() => toHex8(value))

  useEffect(() => {
    setDraftHex8(toHex8(value))
  }, [value])

  useEffect(() => {
    if (!open) return

    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    window.addEventListener('pointerdown', onPointerDown)
    return () => window.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  const rgba = useMemo(() => colord(draftHex8).toRgb(), [draftHex8])

  const applyHex8 = (nextHex8: string) => {
    setDraftHex8(nextHex8)
    onChange(toColorValue(nextHex8))
  }

  const applyRgbChannel = (channel: 'r' | 'g' | 'b' | 'a', nextValue: number) => {
    const nextRgba = {
      ...rgba,
      [channel]:
        channel === 'a'
          ? Math.min(Math.max(nextValue, 0), 100) / 100
          : Math.min(Math.max(Math.round(nextValue), 0), 255),
    }
    applyHex8(rgbaToHex8(nextRgba.r, nextRgba.g, nextRgba.b, nextRgba.a))
  }

  const activePreset = options.includes(value) ? value : ''

  return (
    <div className="color-field" ref={rootRef}>
      <span className="tuning-row-label">{label}</span>
      <div className="color-chip-row">
        {options.map((color) => (
          <button
            key={color}
            className={activePreset === color ? 'color-chip active' : 'color-chip'}
            style={{ background: color }}
            onClick={() => onChange(color)}
          />
        ))}

        <button
          className={!activePreset ? 'color-chip active custom-color-chip' : 'color-chip custom-color-chip'}
          onClick={() => setOpen((current) => !current)}
        >
          <span className="custom-color-chip-fill" style={{ background: value }} />
        </button>
      </div>

      {open ? (
        <div className="color-popover">
          <div className="color-popover-main">
            <HexAlphaColorPicker color={draftHex8} onChange={applyHex8} />
          </div>

          <div className="color-popover-inputs">
            <label className="color-input-group hex">
              <span>Hex</span>
              <input
                value={colord(draftHex8).toHex().replace('#', '').toUpperCase()}
                onChange={(event) => {
                  const next = event.target.value.replace(/[^0-9a-fA-F]/g, '').slice(0, 6)
                  if (next.length === 6) {
                    applyHex8(`#${next}FF`)
                  }
                }}
              />
            </label>

            <label className="color-input-group">
              <span>R</span>
              <input
                type="number"
                min={0}
                max={255}
                value={rgba.r}
                onChange={(event) => applyRgbChannel('r', Number(event.target.value))}
              />
            </label>

            <label className="color-input-group">
              <span>G</span>
              <input
                type="number"
                min={0}
                max={255}
                value={rgba.g}
                onChange={(event) => applyRgbChannel('g', Number(event.target.value))}
              />
            </label>

            <label className="color-input-group">
              <span>B</span>
              <input
                type="number"
                min={0}
                max={255}
                value={rgba.b}
                onChange={(event) => applyRgbChannel('b', Number(event.target.value))}
              />
            </label>

            <label className="color-input-group">
              <span>A</span>
              <input
                type="number"
                min={0}
                max={100}
                value={Math.round(rgba.a * 100)}
                onChange={(event) => applyRgbChannel('a', Number(event.target.value))}
              />
            </label>
          </div>

          <div className="color-popover-swatches">
            {DEFAULT_SWATCHES.map((swatch) => (
              <button
                key={swatch}
                className={colord(value).toHex().toLowerCase() === swatch.toLowerCase() ? 'color-swatch active' : 'color-swatch'}
                style={{ background: swatch }}
                onClick={() => {
                  onChange(swatch)
                  setDraftHex8(toHex8(swatch))
                }}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
