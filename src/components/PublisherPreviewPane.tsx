import type { CSSProperties, MutableRefObject } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

import { toPreviewImageSrc, transformMarkdownPreviewUrl } from '../features/workspace/previewCopy'

interface PublisherPreviewPaneProps {
  previewFallbackReason: string
  previewBusy: boolean
  previewError: string
  currentThemeName: string
  markdownCopyStatus: string
  previewCopyStatus: string
  mobilePreview: boolean
  copyBusy: boolean
  copyBusyKind: 'markdown' | 'preview' | null
  previewVars: CSSProperties
  deferredMarkdown: string
  previewCopyTargetRef: MutableRefObject<HTMLDivElement | null>
  onTogglePreviewMode: () => void
  onCopyMarkdown: () => void
  onCopyPreview: () => void
}

interface PreviewArticleProps {
  deferredMarkdown: string
  previewCopyTargetRef: MutableRefObject<HTMLDivElement | null>
  currentThemeName: string
}

function PreviewArticle({
  deferredMarkdown,
  previewCopyTargetRef,
  currentThemeName,
}: PreviewArticleProps) {
  return (
    <div ref={previewCopyTargetRef} className="preview-theme-shell">
      <div className="preview-theme-banner">
        <span>✨ 预览效果</span>
        <strong>{currentThemeName}</strong>
      </div>
      <article className="preview-article local">
        <div className="preview-local-article">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            urlTransform={(url) => transformMarkdownPreviewUrl(url)}
            components={{
              img: ({ src = '', alt = '' }) => <img src={toPreviewImageSrc(src)} alt={alt} />,
            }}
          >
            {deferredMarkdown}
          </ReactMarkdown>
        </div>
      </article>
    </div>
  )
}

export function PublisherPreviewPane({
  previewFallbackReason,
  previewBusy,
  previewError,
  currentThemeName,
  markdownCopyStatus,
  previewCopyStatus,
  mobilePreview,
  copyBusy,
  copyBusyKind,
  previewVars,
  deferredMarkdown,
  previewCopyTargetRef,
  onTogglePreviewMode,
  onCopyMarkdown,
  onCopyPreview,
}: PublisherPreviewPaneProps) {
  const previewStatusText = previewBusy ? '渲染中...' : previewError || `当前主题：${currentThemeName}`
  const previewStatusClass = previewBusy ? 'status-inline pending' : previewError ? 'status-inline error' : 'status-inline'

  return (
    <div className="panel-stack">
      <div className="preview-unified-header">
        <div className="preview-header-left">
          <div className="preview-title-row">
            <h3>预览效果</h3>
            <span className="preview-theme-chip">{currentThemeName}</span>
          </div>
          <span className="preview-hint">{previewFallbackReason || '主题渲染预览'}</span>
        </div>
        <div className="preview-header-right">
          <button className="editor-action-btn" onClick={onTogglePreviewMode} title={mobilePreview ? '切换电脑视图' : '切换手机视图'}>
            {mobilePreview ? (
              <>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                  <line x1="8" y1="21" x2="16" y2="21" />
                  <line x1="12" y1="17" x2="12" y2="21" />
                </svg>
                <span>电脑</span>
              </>
            ) : (
              <>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
                  <line x1="12" y1="18" x2="12.01" y2="18" />
                </svg>
                <span>手机</span>
              </>
            )}
          </button>
          <span className="preview-divider" />
          <button className="editor-action-btn" disabled={copyBusy} onClick={onCopyMarkdown} title="复制 Markdown 源码">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
              <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
            </svg>
            <span>{copyBusyKind === 'markdown' ? '复制中...' : 'Markdown'}</span>
          </button>
          <button className="editor-action-btn accent" disabled={copyBusy} onClick={onCopyPreview} title="复制排版后的 HTML 到公众号">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
              <polyline points="16 6 12 2 8 6" />
              <line x1="12" y1="2" x2="12" y2="15" />
            </svg>
            <span>{copyBusyKind === 'preview' ? '复制中...' : '复制到公众号'}</span>
          </button>
        </div>
      </div>

      <div className="preview-status-bar">
        <span className={previewStatusClass}>{previewStatusText}</span>
        <div className="preview-copy-statuses">
          {markdownCopyStatus ? <span className="status-inline success">{markdownCopyStatus}</span> : null}
          {previewCopyStatus ? <span className="status-inline success">{previewCopyStatus}</span> : null}
        </div>
      </div>

      <div className="preview-stage">
        {mobilePreview ? (
          <div className="device-frame phone-frame">
            <div className="phone-notch-bar">
              <span className="phone-time">9:41</span>
              <div className="phone-notch" />
              <div className="phone-status-icons">
                <svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor">
                  <path d="M1 6.5a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v4a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5v-4zm3-2a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5v-6zm3-2a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v8a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5v-8zm3-1.5a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v9.5a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5V1z" />
                </svg>
                <svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor">
                  <path d="M15.384 6.116a.485.485 0 0 0-.047-.736A12.444 12.444 0 0 0 8 3C5.87 3 3.97 3.77 2.663 5.38a.485.485 0 0 0-.047.736l.706.706a.485.485 0 0 0 .672.024A9.4 9.4 0 0 1 8 5a9.4 9.4 0 0 1 4.006 1.846.485.485 0 0 0 .672-.024l.706-.706z" />
                  <path d="M13.229 8.271a.482.482 0 0 0-.063-.745A8.444 8.444 0 0 0 8 6c-1.905 0-3.592.698-4.867 1.526a.482.482 0 0 0-.063.745l.706.706a.484.484 0 0 0 .663.029A6.3 6.3 0 0 1 8 8a6.3 6.3 0 0 1 3.561 1.006.484.484 0 0 0 .663-.029l.706-.706z" />
                  <circle cx="8" cy="11" r="1.5" />
                </svg>
                <svg width="20" height="12" viewBox="0 0 20 12" fill="currentColor">
                  <rect x="0" y="1" width="16" height="10" rx="2" ry="2" strokeWidth="1" stroke="currentColor" fill="none" />
                  <rect x="1.5" y="2.5" width="11" height="7" rx="1" fill="currentColor" />
                  <rect x="17" y="4" width="2" height="4" rx="0.5" />
                </svg>
              </div>
            </div>
            <div className="phone-screen">
              <div className="wechat-preview mobile" style={previewVars}>
                <PreviewArticle
                  deferredMarkdown={deferredMarkdown}
                  previewCopyTargetRef={previewCopyTargetRef}
                  currentThemeName={currentThemeName}
                />
              </div>
            </div>
            <div className="phone-home-bar">
              <div className="phone-home-indicator" />
            </div>
          </div>
        ) : (
          <div className="device-frame browser-frame">
            <div className="browser-toolbar">
              <div className="browser-dots">
                <span className="dot dot-red" />
                <span className="dot dot-yellow" />
                <span className="dot dot-green" />
              </div>
              <div className="browser-address-bar">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <span>mp.weixin.qq.com/preview</span>
              </div>
            </div>
            <div className="browser-viewport">
              <div className="wechat-preview desktop" style={previewVars}>
                <PreviewArticle
                  deferredMarkdown={deferredMarkdown}
                  previewCopyTargetRef={previewCopyTargetRef}
                  currentThemeName={currentThemeName}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
