import { ColorField } from './ColorField'
import { IllustrationControlCard } from './IllustrationControlCard'
import { ThemePill } from './ThemePill'
import { TuningRangeField } from './TuningRangeField'

import type {
  AdvancedIllustrationStyle,
  AdvancedIllustrationType,
  BasicIllustrationStyle,
  CoverStylePreset,
  IllustrationAspectRatio,
  IllustrationGallery,
  IllustrationDensity,
  IllustrationMode,
  IllustrationSectionMode,
  IllustrationTaskStatus,
  PreviewCustomization,
} from '../types/contracts'

type SidebarSystemThemePreset = {
  key: string
  name: string
  accent: string
  text: string
  colorful?: boolean
}

interface PublisherSidebarProps {
  previewThemeKey: string
  previewCustomization: PreviewCustomization
  systemThemePresets: SidebarSystemThemePreset[]
  publisherBusy: 'check' | 'publish' | null
  publisherReady: boolean
  contentBackgroundOptions: string[]
  outerBackgroundOptions: string[]
  textColorOptions: string[]
  accentColorOptions: string[]
  lightTextColorOptions: string[]
  title: string
  author: string
  cover: string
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
  coverIllustrationBusy: boolean
  coverIllustrationMessage: string
  coverIllustrationAspectRatio: IllustrationAspectRatio
  coverStylePreset: CoverStylePreset
  illustrationGallery: IllustrationGallery[]
  galleryBusy: boolean
  checkResultMessage: string
  publisherMessage: string
  advancedTypeOptions: Array<{ value: AdvancedIllustrationType; label: string }>
  advancedStyleOptions: Array<{ value: AdvancedIllustrationStyle; label: string }>
  densityOptions: Array<{ value: IllustrationDensity; label: string }>
  coverAspectRatioOptions: Array<{ value: IllustrationAspectRatio; label: string }>
  coverStylePresetOptions: Array<{ value: CoverStylePreset; label: string }>
  illustrationModeLabels: Record<IllustrationMode, string>
  illustrationTypeLabels: Record<string, string>
  illustrationStyleLabels: Record<string, string>
  illustrationDensityLabels: Record<IllustrationDensity, string>
  toPreviewImageSrc: (source?: string) => string
  onApplySystemTheme: (themeKey: string) => void
  onResetCustomization: () => void
  onUpdateCustomization: (patch: Partial<PreviewCustomization>) => void
  onUpdateTitle: (value: string) => void
  onUpdateAuthor: (value: string) => void
  onUpdateCover: (value: string) => void
  onSetIllustrationMode: (mode: IllustrationMode) => void
  onSetIllustrationStyle: (style: BasicIllustrationStyle) => void
  onSetIllustrationAdvancedType: (type: AdvancedIllustrationType) => void
  onSetIllustrationAdvancedStyle: (style: AdvancedIllustrationStyle) => void
  onSetIllustrationDensity: (density: IllustrationDensity) => void
  onSetIllustrationSectionMode: (mode: IllustrationSectionMode) => void
  onSetIllustrationMaxImages: (value: string) => void
  onSetCoverIllustrationAspectRatio: (value: IllustrationAspectRatio) => void
  onSetCoverStylePreset: (value: CoverStylePreset) => void
  onRunIllustration: () => void
  onRunCoverIllustration: () => void
  onRetryFailedIllustrations: () => void
  onSyncGallery: (folderPath: string) => void
  onCheckIpAndMeta: () => void
  onPublishCurrentDraft: () => void
}

export function PublisherSidebar({
  previewThemeKey,
  previewCustomization,
  systemThemePresets,
  publisherBusy,
  publisherReady,
  contentBackgroundOptions,
  outerBackgroundOptions,
  textColorOptions,
  accentColorOptions,
  lightTextColorOptions,
  title,
  author,
  cover,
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
  coverIllustrationBusy,
  coverIllustrationMessage,
  coverIllustrationAspectRatio,
  coverStylePreset,
  illustrationGallery,
  galleryBusy,
  checkResultMessage,
  publisherMessage,
  advancedTypeOptions,
  advancedStyleOptions,
  densityOptions,
  coverAspectRatioOptions,
  coverStylePresetOptions,
  illustrationModeLabels,
  illustrationTypeLabels,
  illustrationStyleLabels,
  illustrationDensityLabels,
  toPreviewImageSrc,
  onApplySystemTheme,
  onResetCustomization,
  onUpdateCustomization,
  onUpdateTitle,
  onUpdateAuthor,
  onUpdateCover,
  onSetIllustrationMode,
  onSetIllustrationStyle,
  onSetIllustrationAdvancedType,
  onSetIllustrationAdvancedStyle,
  onSetIllustrationDensity,
  onSetIllustrationSectionMode,
  onSetIllustrationMaxImages,
  onSetCoverIllustrationAspectRatio,
  onSetCoverStylePreset,
  onRunIllustration,
  onRunCoverIllustration,
  onRetryFailedIllustrations,
  onSyncGallery,
  onCheckIpAndMeta,
  onPublishCurrentDraft,
}: PublisherSidebarProps) {
  const activeSystemTheme = systemThemePresets.find((preset) => preset.key === previewThemeKey) || systemThemePresets[0]
  const effectiveHeadingColor = previewCustomization.headingColor || activeSystemTheme?.accent || '#2f6df6'
  const effectiveSubheadingBackground = previewCustomization.subheadingBackground || activeSystemTheme?.accent || '#2f6df6'
  const effectiveSubheadingTextColor = previewCustomization.subheadingTextColor || '#ffffff'
  const effectiveTextColor = previewCustomization.textColor || activeSystemTheme?.text || '#1f2937'

  return (
    <div className="panel-stack">
      <div className="panel-header">
        <div>
          <h3>主题定制</h3>
          <p>系统主题与预览微调都在这里操作。</p>
        </div>
      </div>

      <div className="theme-panel">
        <div className="card-row">
          <strong>系统主题</strong>
        </div>
        <div className="theme-pills">
          {systemThemePresets.map((preset) => (
            <ThemePill
              key={preset.key}
              label={preset.name}
              accent={preset.accent}
              colorful={preset.colorful}
              active={previewThemeKey === preset.key}
              onClick={() => onApplySystemTheme(preset.key)}
            />
          ))}
        </div>
      </div>

      <div className="theme-panel">
        <div className="card-row">
          <strong>自定义样式</strong>
          <button className="ghost-button tiny" onClick={onResetCustomization}>
            重置微调
          </button>
        </div>

        <div className="tuning-grid">
          <TuningRangeField
            label="主标题字号"
            value={previewCustomization.headingFontSize}
            min={0}
            max={56}
            onChange={(value) => onUpdateCustomization({ headingFontSize: value })}
          />

          <ColorField
            label="主标题颜色"
            value={effectiveHeadingColor}
            options={accentColorOptions}
            onChange={(value) => onUpdateCustomization({ headingColor: value })}
          />

          <TuningRangeField
            label="小标题字号"
            value={previewCustomization.subheadingFontSize}
            min={0}
            max={36}
            onChange={(value) => onUpdateCustomization({ subheadingFontSize: value })}
          />

          <TuningRangeField
            label="小标题圆角"
            value={previewCustomization.subheadingRadius}
            min={0}
            max={32}
            onChange={(value) => onUpdateCustomization({ subheadingRadius: value })}
          />

          <ColorField
            label="小标题底色"
            value={effectiveSubheadingBackground}
            options={accentColorOptions}
            onChange={(value) => onUpdateCustomization({ subheadingBackground: value })}
          />

          <ColorField
            label="小标题文字色"
            value={effectiveSubheadingTextColor}
            options={lightTextColorOptions}
            onChange={(value) => onUpdateCustomization({ subheadingTextColor: value })}
          />

          <TuningRangeField
            label="正文字号"
            value={previewCustomization.fontSize}
            min={0}
            max={24}
            onChange={(value) => onUpdateCustomization({ fontSize: value })}
          />

          <TuningRangeField
            label="段间距"
            value={previewCustomization.paragraphSpacing}
            min={0.8}
            max={2}
            step={0.1}
            onChange={(value) => onUpdateCustomization({ paragraphSpacing: value })}
          />

          <ColorField
            label="文字颜色"
            value={effectiveTextColor}
            options={textColorOptions}
            onChange={(value) => onUpdateCustomization({ textColor: value })}
          />

          <div className="tuning-divider" />

          <ColorField
            label="内容背景色"
            value={previewCustomization.contentBackground}
            options={contentBackgroundOptions}
            onChange={(value) => onUpdateCustomization({ contentBackground: value })}
          />

          <TuningRangeField
            label="内容圆角"
            value={previewCustomization.contentRadius}
            min={0}
            max={24}
            onChange={(value) => onUpdateCustomization({ contentRadius: value })}
          />

          <div className="tuning-divider" />

          <ColorField
            label="外层背景色"
            value={previewCustomization.outerBackground}
            options={outerBackgroundOptions}
            onChange={(value) => onUpdateCustomization({ outerBackground: value })}
          />

          <TuningRangeField
            label="外层边距"
            value={previewCustomization.outerPadding}
            min={0}
            max={24}
            onChange={(value) => onUpdateCustomization({ outerPadding: value })}
          />

          <TuningRangeField
            label="外层圆角"
            value={previewCustomization.outerRadius}
            min={0}
            max={24}
            onChange={(value) => onUpdateCustomization({ outerRadius: value })}
          />
        </div>
      </div>

      <div className="field-group">
        <label>
          <span>文章标题</span>
          <input value={title} onChange={(event) => onUpdateTitle(event.target.value)} placeholder="发布时的文章标题" />
        </label>
        <label>
          <span>作者</span>
          <input value={author} onChange={(event) => onUpdateAuthor(event.target.value)} placeholder="作者名称" />
        </label>
        <label>
          <span>封面</span>
          <input value={cover} onChange={(event) => onUpdateCover(event.target.value)} placeholder="封面图片 URL 或本地路径" />
        </label>
        <div className="field-group-inline">
          <span className="field-inline-label">封面预览</span>
          {cover ? (
            <div className="cover-preview-card">
              <img
                src={toPreviewImageSrc(cover)}
                alt={title || '封面预览'}
                style={{ aspectRatio: coverIllustrationAspectRatio.replace(':', ' / ') }}
              />
            </div>
          ) : (
            <div className="muted">当前还没有可预览的封面图片。</div>
          )}
        </div>
      </div>

      <div className="info-card">
        <strong>封面配图</strong>
        <label>
          <span>风格预设</span>
          <select value={coverStylePreset} onChange={(event) => onSetCoverStylePreset(event.target.value as CoverStylePreset)}>
            {coverStylePresetOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>封面比例</span>
          <select
            value={coverIllustrationAspectRatio}
            onChange={(event) => onSetCoverIllustrationAspectRatio(event.target.value as IllustrationAspectRatio)}
          >
            {coverAspectRatioOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <button
          className="primary-button"
          disabled={coverIllustrationBusy || illustrationBusy || illustrationStatus?.running}
          onClick={onRunCoverIllustration}
        >
          {coverIllustrationBusy || illustrationStatus?.running ? '封面配图生成中...' : '生成封面配图（独立）'}
        </button>
        <div className="muted">{coverIllustrationMessage || '封面配图只生成 1 张图，并自动回填到上方封面字段，不改正文。'}</div>
      </div>

      <IllustrationControlCard
        illustrationMode={illustrationMode}
        illustrationStyle={illustrationStyle}
        illustrationAdvancedType={illustrationAdvancedType}
        illustrationAdvancedStyle={illustrationAdvancedStyle}
        illustrationDensity={illustrationDensity}
        illustrationSectionMode={illustrationSectionMode}
        illustrationMaxImages={illustrationMaxImages}
        illustrationBusy={illustrationBusy}
        illustrationStatus={illustrationStatus}
        illustrationMessage={illustrationMessage}
        advancedTypeOptions={advancedTypeOptions}
        advancedStyleOptions={advancedStyleOptions}
        densityOptions={densityOptions}
        illustrationModeLabels={illustrationModeLabels}
        illustrationTypeLabels={illustrationTypeLabels}
        illustrationStyleLabels={illustrationStyleLabels}
        illustrationDensityLabels={illustrationDensityLabels}
        onSetIllustrationMode={onSetIllustrationMode}
        onSetIllustrationStyle={onSetIllustrationStyle}
        onSetIllustrationAdvancedType={onSetIllustrationAdvancedType}
        onSetIllustrationAdvancedStyle={onSetIllustrationAdvancedStyle}
        onSetIllustrationDensity={onSetIllustrationDensity}
        onSetIllustrationSectionMode={onSetIllustrationSectionMode}
        onSetIllustrationMaxImages={onSetIllustrationMaxImages}
        onRunIllustration={onRunIllustration}
        onRetryFailedIllustrations={onRetryFailedIllustrations}
      />

      <div className="info-card">
        <strong>文章图库</strong>
        {illustrationGallery.length ? (
          <div className="gallery-list">
            {illustrationGallery.slice(0, 4).map((gallery) => (
              <div className="gallery-card" key={gallery.folderPath}>
                <div className="card-row">
                  <div>
                    <strong>{gallery.articleTitle}</strong>
                    <div className="muted">{gallery.images.filter((item) => item.ok).length} 张可用图片</div>
                  </div>
                  <button className="ghost-button tiny" disabled={galleryBusy} onClick={() => onSyncGallery(gallery.folderPath)}>
                    {galleryBusy ? '同步中...' : '同步到 Markdown'}
                  </button>
                </div>
                <div className="gallery-strip">
                  {gallery.images
                    .filter((item) => item.ok)
                    .slice(0, 4)
                    .map((image) => (
                      <img key={image.file} src={toPreviewImageSrc(image.markdownImagePath)} alt={image.title} title={image.title} />
                    ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="muted">当前还没有同步到可复用图库。</div>
        )}
      </div>

      <div className="info-card">
        <strong>发布前检查</strong>
        <p>先检查微信 API 白名单，再执行正式推送。</p>
        <button className="primary-button" disabled={!publisherReady || publisherBusy === 'check'} onClick={onCheckIpAndMeta}>
          {publisherBusy === 'check' ? '检查中...' : '检查 IP 白名单'}
        </button>
        <div className="muted">{checkResultMessage || '缺少配置时会自动禁用。'}</div>
      </div>

      <div className="info-card">
        <strong>推送到公众号草稿箱</strong>
        <button className="primary-button accent" disabled={!publisherReady || publisherBusy === 'publish'} onClick={onPublishCurrentDraft}>
          {publisherBusy === 'publish' ? '推送中...' : '确认推送草稿'}
        </button>
        <div className="muted">{publisherMessage || '成功后可直接去公众号后台草稿箱查看。'}</div>
      </div>
    </div>
  )
}
