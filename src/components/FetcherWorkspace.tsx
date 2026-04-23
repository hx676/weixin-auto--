import type { FetchedArticle } from '../types/contracts'
import { ThreePanelLayout } from './ThreePanelLayout'

interface FetcherWorkspaceProps {
  fetchUrl: string
  maxChars: number
  fetcherStatus: string
  fetching: boolean
  fetchedArticle: FetchedArticle | null
  toPreviewImageSrc: (source?: string) => string
  onFetchUrlChange: (value: string) => void
  onMaxCharsChange: (value: number) => void
  onRunFetcher: () => void
  onImportFetchedArticle: () => void
  onExportFetchedMarkdown: () => void
}

export function FetcherWorkspace({
  fetchUrl,
  maxChars,
  fetcherStatus,
  fetching,
  fetchedArticle,
  toPreviewImageSrc,
  onFetchUrlChange,
  onMaxCharsChange,
  onRunFetcher,
  onImportFetchedArticle,
  onExportFetchedMarkdown,
}: FetcherWorkspaceProps) {
  return (
    <ThreePanelLayout
      rightLabel="抓取结果"
      left={
        <div className="panel-stack">
          <div className="panel-header">
            <div>
              <h3>文章抓取</h3>
              <p>输入网页或公众号文章链接，抓取正文 Markdown。</p>
            </div>
          </div>

          <div className="field-group">
            <label>
              <span>文章 URL</span>
              <textarea
                rows={5}
                value={fetchUrl}
                onChange={(event) => onFetchUrlChange(event.target.value)}
                placeholder="https://mp.weixin.qq.com/s/..."
              />
            </label>
            <label>
              <span>最大字符数</span>
              <input
                type="number"
                min={500}
                max={50000}
                value={maxChars}
                onChange={(event) => onMaxCharsChange(Number(event.target.value))}
              />
            </label>
          </div>

          <div className="info-card">
            <strong>运行环境</strong>
            <p>{fetcherStatus}</p>
          </div>

          <button className="primary-button accent" disabled={fetching} onClick={onRunFetcher}>
            {fetching ? '抓取中...' : '开始抓取'}
          </button>
        </div>
      }
      center={
        <div className="panel-stack">
          <div className="panel-header">
            <div>
              <h3>抓取结果 Markdown</h3>
              <p>这里展示脚本返回的正文，可继续微调后导入排版工作台。</p>
            </div>
          </div>
          <div className="result-editor">
            <pre>{fetchedArticle?.markdown || '抓取结果会显示在这里。'}</pre>
          </div>
        </div>
      }
      right={
        <div className="panel-stack">
          <div className="panel-header">
            <div>
              <h3>结果操作</h3>
              <p>主动作导入排版区，次动作导出 Markdown。</p>
            </div>
          </div>

          <div className="field-group">
            <label>
              <span>标题</span>
              <input value={fetchedArticle?.title || ''} readOnly />
            </label>
            <div className="field-group-inline">
              <span className="field-inline-label">封面</span>
              {fetchedArticle?.coverUrl ? (
                <div className="cover-preview-card">
                  <img src={toPreviewImageSrc(fetchedArticle.coverUrl)} alt={fetchedArticle.title || '封面预览'} />
                </div>
              ) : (
                <div className="muted">当前没有抓取到封面图片。</div>
              )}
              <input value={fetchedArticle?.coverUrl || ''} readOnly />
            </div>
            <label>
              <span>原文链接</span>
              <input value={fetchedArticle?.sourceUrl || ''} readOnly />
            </label>
          </div>

          <button className="primary-button accent" disabled={!fetchedArticle} onClick={onImportFetchedArticle}>
            导入排版发布
          </button>
          <button className="ghost-button" disabled={!fetchedArticle} onClick={onExportFetchedMarkdown}>
            导出 Markdown
          </button>
        </div>
      }
    />
  )
}
