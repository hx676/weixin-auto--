import type {
  AdvancedIllustrationStyle,
  AdvancedIllustrationType,
  BasicIllustrationStyle,
  IllustrationDensity,
  IllustrationMode,
  IllustrationSectionMode,
  IllustrationTaskStatus,
} from '../types/contracts'

interface IllustrationControlCardProps {
  illustrationMode: IllustrationMode
  illustrationStyle: BasicIllustrationStyle
  illustrationAdvancedType: AdvancedIllustrationType
  illustrationAdvancedStyle: AdvancedIllustrationStyle
  illustrationDensity: IllustrationDensity
  illustrationSectionMode: IllustrationSectionMode
  illustrationMaxImages: string
  illustrationBusy: boolean
  illustrationStatus: IllustrationTaskStatus | null
  illustrationMessage: string
  advancedTypeOptions: Array<{ value: AdvancedIllustrationType; label: string }>
  advancedStyleOptions: Array<{ value: AdvancedIllustrationStyle; label: string }>
  densityOptions: Array<{ value: IllustrationDensity; label: string }>
  illustrationModeLabels: Record<IllustrationMode, string>
  illustrationTypeLabels: Record<string, string>
  illustrationStyleLabels: Record<string, string>
  illustrationDensityLabels: Record<IllustrationDensity, string>
  onSetIllustrationMode: (mode: IllustrationMode) => void
  onSetIllustrationStyle: (style: BasicIllustrationStyle) => void
  onSetIllustrationAdvancedType: (type: AdvancedIllustrationType) => void
  onSetIllustrationAdvancedStyle: (style: AdvancedIllustrationStyle) => void
  onSetIllustrationDensity: (density: IllustrationDensity) => void
  onSetIllustrationSectionMode: (mode: IllustrationSectionMode) => void
  onSetIllustrationMaxImages: (value: string) => void
  onRunIllustration: () => void
  onRetryFailedIllustrations: () => void
}

const MIN_MAX_IMAGES = 1
const MAX_MAX_IMAGES = 200
const DEFAULT_MAX_IMAGES = 12

function parseMaxImages(value: string) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return null
  return Math.min(MAX_MAX_IMAGES, Math.max(MIN_MAX_IMAGES, Math.round(numeric)))
}

export function IllustrationControlCard({
  illustrationMode,
  illustrationStyle,
  illustrationAdvancedType,
  illustrationAdvancedStyle,
  illustrationDensity,
  illustrationSectionMode,
  illustrationMaxImages,
  illustrationBusy,
  illustrationStatus,
  illustrationMessage,
  advancedTypeOptions,
  advancedStyleOptions,
  densityOptions,
  illustrationModeLabels,
  illustrationTypeLabels,
  illustrationStyleLabels,
  illustrationDensityLabels,
  onSetIllustrationMode,
  onSetIllustrationStyle,
  onSetIllustrationAdvancedType,
  onSetIllustrationAdvancedStyle,
  onSetIllustrationDensity,
  onSetIllustrationSectionMode,
  onSetIllustrationMaxImages,
  onRunIllustration,
  onRetryFailedIllustrations,
}: IllustrationControlCardProps) {
  const currentMaxImages = parseMaxImages(illustrationMaxImages) ?? DEFAULT_MAX_IMAGES

  const stepMaxImages = (delta: number) => {
    const next = Math.min(MAX_MAX_IMAGES, Math.max(MIN_MAX_IMAGES, currentMaxImages + delta))
    onSetIllustrationMaxImages(String(next))
  }

  const handleMaxImagesInput = (raw: string) => {
    const digitsOnly = raw.replace(/\D+/g, '')
    if (!digitsOnly) {
      onSetIllustrationMaxImages('')
      return
    }
    const numeric = parseMaxImages(digitsOnly)
    onSetIllustrationMaxImages(String(numeric ?? DEFAULT_MAX_IMAGES))
  }

  const commitMaxImagesInput = () => {
    const numeric = parseMaxImages(illustrationMaxImages)
    onSetIllustrationMaxImages(String(numeric ?? DEFAULT_MAX_IMAGES))
  }

  const currentType = illustrationStatus?.type || (illustrationMode === 'advanced' ? illustrationAdvancedType : 'basic')
  const currentStyle = illustrationStatus?.style || (illustrationMode === 'advanced' ? illustrationAdvancedStyle : illustrationStyle)
  const currentDensity =
    (illustrationStatus?.density || (illustrationMode === 'advanced' ? illustrationDensity : 'per-section')) as IllustrationDensity

  return (
    <div className="info-card">
      <strong>自动配图</strong>
      <div className="theme-pills">
        <button
          className={`theme-pill cloud ${illustrationMode === 'basic' ? 'active' : ''}`}
          onClick={() => onSetIllustrationMode('basic')}
          type="button"
        >
          基础模式
        </button>
        <button
          className={`theme-pill cloud ${illustrationMode === 'advanced' ? 'active' : ''}`}
          onClick={() => onSetIllustrationMode('advanced')}
          type="button"
        >
          高级模式
        </button>
      </div>

      {illustrationMode === 'advanced' ? (
        <>
          <label>
            <span>配图类型</span>
            <select
              value={illustrationAdvancedType}
              onChange={(event) => onSetIllustrationAdvancedType(event.target.value as AdvancedIllustrationType)}
            >
              {advancedTypeOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>风格体系</span>
            <select
              value={illustrationAdvancedStyle}
              onChange={(event) => onSetIllustrationAdvancedStyle(event.target.value as AdvancedIllustrationStyle)}
            >
              {advancedStyleOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>图像密度</span>
            <select value={illustrationDensity} onChange={(event) => onSetIllustrationDensity(event.target.value as IllustrationDensity)}>
              {densityOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </>
      ) : (
        <label>
          <span>配图风格</span>
          <select value={illustrationStyle} onChange={(event) => onSetIllustrationStyle(event.target.value as BasicIllustrationStyle)}>
            <option value="blueprint">风格 2：建筑蓝图编辑风</option>
            <option value="sketch">风格 1：简约手绘风</option>
          </select>
        </label>
      )}

      <label>
        <span>配图范围</span>
        <select value={illustrationSectionMode} onChange={(event) => onSetIllustrationSectionMode(event.target.value as IllustrationSectionMode)}>
          <option value="h2-h3">H2 + H3 全部配图</option>
          <option value="h2-only">只给 H2 配图</option>
        </select>
      </label>

      <label>
        <span>配图多少张</span>
        <div className="quantity-stepper" role="group" aria-label="配图数量">
          <button
            className="stepper-btn"
            type="button"
            onClick={() => stepMaxImages(-1)}
            disabled={currentMaxImages <= MIN_MAX_IMAGES}
            aria-label="减少配图数量"
          >
            -
          </button>
          <input
            className="stepper-input"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={illustrationMaxImages}
            onChange={(event) => handleMaxImagesInput(event.target.value)}
            onBlur={commitMaxImagesInput}
            placeholder={String(DEFAULT_MAX_IMAGES)}
            aria-label="配图多少张"
          />
          <button
            className="stepper-btn"
            type="button"
            onClick={() => stepMaxImages(1)}
            disabled={currentMaxImages >= MAX_MAX_IMAGES}
            aria-label="增加配图数量"
          >
            +
          </button>
        </div>
        <em className="stepper-hint">1-200</em>
      </label>

      <div className="runtime-grid">
        <div className="runtime-card">
          <span>当前模式</span>
          <strong>{illustrationModeLabels[illustrationStatus?.mode || illustrationMode]}</strong>
        </div>
        <div className="runtime-card">
          <span>当前 provider</span>
          <strong>{illustrationStatus?.provider || 'none'}</strong>
        </div>
        <div className="runtime-card">
          <span>当前类型</span>
          <strong>{illustrationTypeLabels[currentType] || currentType}</strong>
        </div>
        <div className="runtime-card">
          <span>当前风格</span>
          <strong>{illustrationStyleLabels[currentStyle] || currentStyle}</strong>
        </div>
        <div className="runtime-card">
          <span>当前密度</span>
          <strong>{illustrationDensityLabels[currentDensity]}</strong>
        </div>
        <div className="runtime-card">
          <span>当前比例</span>
          <strong>{illustrationStatus?.aspectRatio || '16:9'}</strong>
        </div>
        <div className="runtime-card">
          <span>并发数</span>
          <strong>{illustrationStatus?.concurrency ?? 10}</strong>
        </div>
        <div className="runtime-card">
          <span>当前进度</span>
          <strong>{illustrationStatus ? `${illustrationStatus.completed}/${illustrationStatus.total}` : '0/0'}</strong>
        </div>
        <div className="runtime-card">
          <span>当前段落</span>
          <strong>{illustrationStatus?.currentTitle || '未开始'}</strong>
        </div>
        <div className="runtime-card">
          <span>成功数</span>
          <strong>{illustrationStatus?.successCount ?? 0}</strong>
        </div>
        <div className="runtime-card">
          <span>失败数</span>
          <strong>{illustrationStatus?.failureCount ?? 0}</strong>
        </div>
      </div>

      <button className="primary-button" disabled={illustrationBusy || illustrationStatus?.running} onClick={onRunIllustration}>
        {illustrationBusy || illustrationStatus?.running ? '配图任务运行中...' : '启动自动配图'}
      </button>

      <button
        className="ghost-button"
        disabled={illustrationBusy || illustrationStatus?.running || !illustrationStatus?.failureCount}
        onClick={onRetryFailedIllustrations}
      >
        重试失败项
      </button>

      <div className="muted">
        {illustrationStatus?.message ||
          illustrationMessage ||
          (illustrationMode === 'advanced'
            ? '高级模式会先生成 outline.md 和 prompts/，再按 type / style / density 执行出图。'
            : '默认并发 10 张；会自动识别 `GRSAI_API_KEY` 或 `GEMINI_API_KEY`。')}
      </div>
    </div>
  )
}
