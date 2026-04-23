import { useMemo, useRef } from 'react'
import MDEditor from '@uiw/react-md-editor'

interface PublisherEditorPaneProps {
  markdown: string
  onMarkdownChange: (value: string) => void
  onChooseMarkdownFile: () => void
  onClearMarkdown: () => void
}

type EditorSnippet = {
  key: string
  label: string
  content: string
  image?: boolean
}

const EDITOR_SNIPPETS: EditorSnippet[] = [
  { key: 'lead', label: '导语', content: '> 导语：在这里写 1-2 句，先给读者结论。\n\n' },
  { key: 'tip', label: '提示', content: '> 💡 提示：这里填写关键信息。\n\n' },
  { key: 'note', label: '注意', content: '> 📌 注意：这里填写注意事项。\n\n' },
  { key: 'warn', label: '警告', content: '> ⚠️ 警告：这里填写风险提醒。\n\n' },
  { key: 'pull', label: '金句', content: '> **「在这里写一句金句」**\n\n' },
  { key: 'table', label: '表格', content: '| 项目 | 说明 | 备注 |\n| --- | --- | --- |\n| 示例 | 示例 | 示例 |\n\n' },
  { key: 'sign', label: '落款', content: '---\n作者：你的名字\n公众号：你的公众号\n\n' },
  { key: 'fig', label: '配图', content: '![配图说明](https://example.com/image.jpg "图注（可选）")\n\n', image: true },
  { key: 'cover', label: '封面图', content: '![封面图](https://example.com/cover.jpg "封面图注（可选）")\n\n', image: true },
  { key: 'quote', label: '引用图', content: '![引用图](https://example.com/quote.jpg "图片来源（可选）")\n\n', image: true },
]

function buildEditorMetrics(markdown: string) {
  const markdownWithoutCode = markdown.replace(/```[\s\S]*?```/g, ' ')
  const plainText = markdownWithoutCode
    .replace(/!\[[^\]]*\]\([^)]+\)/g, ' ')
    .replace(/[`#>*_\-\[\]\(\)|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const charCount = plainText.replace(/\s/g, '').length
  const paragraphCount = markdown
    .split(/\n{2,}/)
    .map((section) => section.trim())
    .filter(Boolean).length
  const readingMinutes = charCount === 0 ? 0 : Math.max(1, Math.ceil(charCount / 280))

  return { charCount, paragraphCount, readingMinutes }
}

export function PublisherEditorPane({
  markdown,
  onMarkdownChange,
  onChooseMarkdownFile,
  onClearMarkdown,
}: PublisherEditorPaneProps) {
  const editorHostRef = useRef<HTMLDivElement | null>(null)
  const metrics = useMemo(() => buildEditorMetrics(markdown), [markdown])

  const insertSnippetAtCursor = (snippet: string) => {
    const textarea = editorHostRef.current?.querySelector<HTMLTextAreaElement>('.w-md-editor-text-input')
    if (!textarea) {
      const spacer = markdown && !markdown.endsWith('\n') ? '\n\n' : ''
      onMarkdownChange(`${markdown}${spacer}${snippet}`)
      return
    }

    textarea.focus()

    // 优先用编辑命令插入，尽量保留浏览器原生 undo/redo 栈。
    let insertedWithCommand = false
    try {
      insertedWithCommand = document.execCommand('insertText', false, snippet)
    } catch {
      insertedWithCommand = false
    }

    if (insertedWithCommand) {
      return
    }

    const start = typeof textarea.selectionStart === 'number' ? textarea.selectionStart : markdown.length
    const end = typeof textarea.selectionEnd === 'number' ? textarea.selectionEnd : markdown.length

    textarea.setRangeText(snippet, start, end, 'end')
    textarea.dispatchEvent(new Event('input', { bubbles: true }))
  }

  const focusEditorTextarea = () => {
    const textarea = editorHostRef.current?.querySelector<HTMLTextAreaElement>('.w-md-editor-text-input')
    if (!textarea) return
    if (document.activeElement === textarea) return
    textarea.focus()
  }

  return (
    <div className="panel-stack">
      <div className="editor-unified-header">
        <div className="editor-header-left">
          <h3>Markdown 编辑区</h3>
          <span className="editor-hint">支持导入、粘贴和抓取接力</span>
        </div>
        <div className="editor-header-actions">
          <button className="editor-action-btn" onClick={onChooseMarkdownFile} title="打开本地 .md 文件">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 19a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v1" />
              <path d="M20 16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z" />
            </svg>
            <span>打开</span>
          </button>
          <button className="editor-action-btn danger" onClick={onClearMarkdown} title="清空编辑器内容">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6h18" />
              <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
              <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
              <line x1="10" y1="11" x2="10" y2="17" />
              <line x1="14" y1="11" x2="14" y2="17" />
            </svg>
            <span>清空</span>
          </button>
        </div>
      </div>

      <div className="editor-meta-row">
        <span className="editor-meta-item">字数 {metrics.charCount}</span>
        <span className="editor-meta-item">段落 {metrics.paragraphCount}</span>
        <span className="editor-meta-item">预计阅读 {metrics.readingMinutes} 分钟</span>
      </div>

      <div className="editor-snippet-card">
        <span className="editor-snippet-label">快捷插入</span>
        <div className="editor-snippet-row">
          {EDITOR_SNIPPETS.map((snippet) => (
            <button
              key={snippet.key}
              type="button"
              className={snippet.image ? 'editor-snippet-btn image' : 'editor-snippet-btn'}
              onClick={() => insertSnippetAtCursor(snippet.content)}
              title={`插入${snippet.label}模板`}
            >
              {snippet.label}
            </button>
          ))}
        </div>
      </div>

      <div
        ref={editorHostRef}
        data-color-mode="light"
        className="editor-wrap"
        onMouseDown={(event) => {
          const target = event.target as HTMLElement | null
          if (target?.closest('.w-md-editor-toolbar')) return
          window.requestAnimationFrame(focusEditorTextarea)
        }}
      >
        <MDEditor
          className="md-editor-no-highlight"
          height="100%"
          minHeight={0}
          style={{ height: '100%' }}
          value={markdown}
          preview="edit"
          highlightEnable={false}
          visibleDragbar={false}
          textareaProps={{ placeholder: '在这里输入 Markdown 内容...' }}
          onChange={(value) => onMarkdownChange(value || '')}
        />
      </div>
    </div>
  )
}
