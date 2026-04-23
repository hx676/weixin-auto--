interface ThemePillProps {
  label: string
  active: boolean
  accent: string
  colorful?: boolean
  onClick: () => void
}

export function ThemePill({
  label,
  active,
  accent,
  colorful,
  onClick,
}: ThemePillProps) {
  return (
    <button
      className={active ? 'theme-pill active' : 'theme-pill'}
      style={
        colorful
          ? {
              background:
                'linear-gradient(90deg, #ff6b6b 0%, #f59e0b 25%, #22c55e 50%, #3b82f6 75%, #a855f7 100%)',
              color: '#ffffff',
            }
          : {
              borderColor: accent,
              color: accent,
            }
      }
      onClick={onClick}
    >
      {label}
    </button>
  )
}
