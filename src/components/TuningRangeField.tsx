function clampNumber(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

interface TuningRangeFieldProps {
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
}

export function TuningRangeField({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: TuningRangeFieldProps) {
  return (
    <label className="range-field tuning-row">
      <span className="tuning-row-label">{label}</span>
      <div className="tuning-row-control">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      </div>
      <input
        className="range-value-input"
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(clampNumber(Number(event.target.value || value), min, max))}
      />
    </label>
  )
}
