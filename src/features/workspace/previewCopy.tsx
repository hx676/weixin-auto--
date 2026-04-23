import type { ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'
import { renderToStaticMarkup } from 'react-dom/server'
import remarkGfm from 'remark-gfm'

function blobToDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

export async function hydrateCopyHtml(rawHtml: string) {
  return hydrateCopyHtmlWithOptions(rawHtml, { imageMode: 'data-url' })
}

type HydrateImageMode = 'data-url' | 'source'

function fromPreviewImageSrc(source?: string) {
  if (!source) return ''
  if (!source.startsWith('local-image://')) return source
  try {
    const url = new URL(source)
    const encoded = url.searchParams.get('source')
    if (!encoded) return source
    return decodeURIComponent(encoded)
  } catch {
    return source
  }
}

export async function hydrateCopyHtmlWithOptions(rawHtml: string, options: { imageMode?: HydrateImageMode } = {}) {
  const imageMode = options.imageMode || 'data-url'
  const container = document.createElement('div')
  container.innerHTML = rawHtml

  container.querySelectorAll('.preview-theme-banner, .toolbar, .status-bar-content, .phone-status-bar, .phone-home-indicator').forEach((node) => node.remove())

  const images = Array.from(container.querySelectorAll('img'))
  await Promise.all(
    images.map(async (img) => {
      const rawSrc = img.getAttribute('src') || img.getAttribute('data-src') || ''
      const normalizedSrc = toPreviewImageSrc(rawSrc)
      const sourceSrc = fromPreviewImageSrc(rawSrc) || fromPreviewImageSrc(normalizedSrc)
      if (!normalizedSrc) return

      if (imageMode === 'source') {
        img.setAttribute('src', sourceSrc || normalizedSrc)
      } else {
        try {
          if (/^(local-image:\/\/|file:\/\/\/)/i.test(normalizedSrc)) {
            const response = await fetch(normalizedSrc)
            const blob = await response.blob()
            img.setAttribute('src', await blobToDataUrl(blob))
          } else {
            img.setAttribute('src', normalizedSrc)
          }
        } catch {
          img.setAttribute('src', normalizedSrc)
        }
      }

      img.removeAttribute('srcset')
      img.style.maxWidth = img.style.maxWidth || '100%'
      img.style.display = img.style.display || 'block'
      img.style.margin = img.style.margin || '12px auto'
      img.style.height = img.style.height || 'auto'
    })
  )

  container.querySelectorAll('a[href]').forEach((anchor) => {
    const replacement = document.createElement('span')
    replacement.innerHTML = anchor.innerHTML
    replacement.setAttribute(
      'style',
      [
        anchor instanceof HTMLElement && anchor.style.color ? `color:${anchor.style.color}` : '',
        'text-decoration: underline',
        'text-decoration-thickness: 2px',
        'text-underline-offset: 3px',
      ]
        .filter(Boolean)
        .join(';')
    )
    anchor.replaceWith(replacement)
  })

  container.querySelectorAll('pre').forEach((pre) => {
    if (!(pre instanceof HTMLElement)) return
    pre.style.backgroundColor = pre.style.backgroundColor || 'transparent'
    pre.style.borderRadius = pre.style.borderRadius || '0'
    pre.style.padding = pre.style.padding || '0'
    pre.style.margin = pre.style.margin || '0'
    pre.style.border = pre.style.border || 'none'
    pre.style.boxShadow = pre.style.boxShadow || 'none'
    pre.style.overflow = pre.style.overflow || 'auto'
    pre.style.fontSize = pre.style.fontSize || '14px'
    pre.style.lineHeight = pre.style.lineHeight || '1.45'
    pre.style.fontFamily = pre.style.fontFamily || 'SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace'
  })

  container.querySelectorAll('table').forEach((table) => {
    if (!(table instanceof HTMLElement)) return
    table.style.borderCollapse = 'collapse'
    table.style.width = table.style.width || '100%'
    table.style.margin = table.style.margin || '16px 0'

    table.querySelectorAll('th, td').forEach((cell) => {
      if (!(cell instanceof HTMLElement)) return
      if (!cell.style.border) {
        cell.style.border = '1px solid #dfe2e5'
      }
      if (!cell.style.padding) {
        cell.style.padding = '8px 12px'
      }
    })

    table.querySelectorAll('th').forEach((header) => {
      if (!(header instanceof HTMLElement)) return
      if (!header.style.backgroundColor && !header.style.background) {
        header.style.backgroundColor = '#f6f8fa'
      }
      if (!header.style.fontWeight) {
        header.style.fontWeight = '700'
      }
    })
  })

  container.querySelectorAll('ul, ol').forEach((list) => {
    if (!(list instanceof HTMLElement)) return
    if (!list.style.paddingLeft && !list.style.paddingInlineStart) {
      list.style.paddingLeft = '2em'
    }
    if (!list.style.margin) {
      list.style.margin = '0 0 16px'
    }
  })

  container.querySelectorAll('li').forEach((item) => {
    if (!(item instanceof HTMLElement)) return
    if (!item.style.margin) {
      item.style.margin = '0.35em 0'
    }
  })

  container.querySelectorAll('p, div').forEach((element) => {
    if (!(element instanceof HTMLElement)) return
    const text = (element.textContent || '').replace(/\u00A0/g, ' ').trim()
    const hasOnlyBreaks =
      element.childElementCount > 0 &&
      Array.from(element.children).every((child) => child.tagName.toLowerCase() === 'br')

    if (!text && (hasOnlyBreaks || element.childElementCount === 0)) {
      element.innerHTML = '<br/>'
      element.style.margin = element.style.margin || '0.6em 0'
      element.style.lineHeight = element.style.lineHeight || '1.75'
      element.style.fontSize = element.style.fontSize || '16px'
    }
  })

  return container.innerHTML
}

function toFileUrl(source: string) {
  if (source.startsWith('file:///')) return source
  if (/^[a-zA-Z]:[\\/]/.test(source)) {
    return `file:///${source.replace(/\\/g, '/')}`
  }
  if (source.startsWith('/')) {
    return `file://${source}`
  }
  return source
}

export function toPreviewImageSrc(source?: string) {
  if (!source) return ''
  if (source.startsWith('file:///') || /^[a-zA-Z]:[\\/]/.test(source) || source.startsWith('/')) {
    return `local-image://asset?source=${encodeURIComponent(toFileUrl(source))}`
  }
  try {
    const url = new URL(source)
    if (['mmbiz.qpic.cn', 'mmbiz.qlogo.cn', 'res.wx.qq.com'].includes(url.hostname)) {
      return `local-image://asset?source=${encodeURIComponent(source)}`
    }
  } catch {
    return source
  }
  return source
}

export function rewriteLocalImageUrlsInHtml(html: string) {
  return html.replace(/src="(file:\/\/\/[^"]+)"/g, (_match, source) => {
    return `src="${toPreviewImageSrc(source)}"`
  })
}

export function hasLocalMarkdownImages(markdown: string) {
  return /!\[[^\]]*\]\((file:\/\/\/[^)]+)\)/i.test(markdown)
}

export function transformMarkdownPreviewUrl(url: string) {
  return toPreviewImageSrc(url)
}

function hexToRgba(hex: string, alpha: number) {
  const normalized = hex.replace('#', '')
  const full =
    normalized.length === 3
      ? normalized
          .split('')
          .map((char) => char + char)
          .join('')
      : normalized
  const value = Number.parseInt(full, 16)
  const r = (value >> 16) & 255
  const g = (value >> 8) & 255
  const b = value & 255
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export type CopyThemeConfig = {
  accent: string
  soft: string
  text: string
  headingColor: string
  codeBg: string
  codeColor: string
  headingFontSize: number
  subheadingFontSize: number
  subheadingRadius: number
  subheadingBackground: string
  subheadingTextColor: string
  fontSize: number
  paragraphGap: number
  contentBackground: string
  contentRadius: number
  outerBackground: string
  outerPadding: number
  outerRadius: number
}

function createCopyMarkdownComponents(
  theme: CopyThemeConfig,
  resolveImageSrc: (source: string) => string = toPreviewImageSrc
) {
  const borderColor = hexToRgba(theme.accent, 0.18)

  return {
    h1: ({ children }: { children?: ReactNode }) => (
      <h1
        style={{
          borderBottom: `2px solid ${theme.headingColor}`,
          color: theme.headingColor,
          fontSize: `${theme.headingFontSize}px`,
          fontWeight: 700,
          lineHeight: 1.35,
          margin: '0 0 24px',
          paddingBottom: '0.4em',
          textAlign: 'center',
        }}
      >
        {children}
      </h1>
    ),
    h2: ({ children }: { children?: ReactNode }) => (
      <h2
        style={{
          backgroundColor: theme.subheadingBackground,
          borderRadius: `${theme.subheadingRadius}px`,
          boxShadow: `0 10px 18px ${hexToRgba(theme.subheadingBackground, 0.22)}`,
          color: theme.subheadingTextColor,
          display: 'inline-block',
          fontSize: `${theme.subheadingFontSize}px`,
          fontWeight: 700,
          lineHeight: 1.6,
          margin: '28px 0 18px',
          padding: '0.45em 1.1em',
        }}
      >
        {children}
      </h2>
    ),
    h3: ({ children }: { children?: ReactNode }) => (
      <p
        style={{
          backgroundColor: theme.soft,
          borderLeft: `4px solid ${theme.accent}`,
          borderRadius: '0 12px 12px 0',
          color: theme.accent,
          fontSize: `${theme.subheadingFontSize}px`,
          fontWeight: 700,
          lineHeight: 1.6,
          margin: '24px 0 16px',
          padding: '0.55em 0.85em',
        }}
      >
        {children}
      </p>
    ),
    h4: ({ children }: { children?: ReactNode }) => (
      <h4
        style={{
          color: theme.accent,
          fontSize: `${Math.max(theme.subheadingFontSize - 2, 0)}px`,
          fontWeight: 700,
          lineHeight: 1.5,
          margin: '20px 0 12px',
        }}
      >
        {children}
      </h4>
    ),
    p: ({ children }: { children?: ReactNode }) => (
      <p style={{ color: theme.text, lineHeight: 1.85, margin: `${theme.paragraphGap}em 0` }}>{children}</p>
    ),
    strong: ({ children }: { children?: ReactNode }) => (
      <strong style={{ color: theme.text, fontWeight: 700 }}>{children}</strong>
    ),
    em: ({ children }: { children?: ReactNode }) => (
      <em style={{ color: theme.text, fontStyle: 'italic' }}>{children}</em>
    ),
    ul: ({ children }: { children?: ReactNode }) => (
      <ul
        style={{
          color: theme.text,
          lineHeight: 1.85,
          listStyleType: 'disc',
          margin: `${theme.paragraphGap}em 0`,
          paddingLeft: '2em',
        }}
      >
        {children}
      </ul>
    ),
    ol: ({ children }: { children?: ReactNode }) => (
      <ol
        style={{
          color: theme.text,
          lineHeight: 1.85,
          listStyleType: 'decimal',
          margin: `${theme.paragraphGap}em 0`,
          paddingLeft: '2em',
        }}
      >
        {children}
      </ol>
    ),
    li: ({ children }: { children?: ReactNode }) => <li style={{ margin: '0.35em 0' }}>{children}</li>,
    blockquote: ({ children }: { children?: ReactNode }) => (
      <div
        style={{
          backgroundColor: theme.soft,
          borderLeft: `4px solid ${theme.accent}`,
          borderRadius: '0 12px 12px 0',
          color: theme.text,
          margin: `${theme.paragraphGap}em 0`,
          padding: '0.9em 1em',
        }}
      >
        {children}
      </div>
    ),
    pre: ({ children }: { children?: ReactNode }) => (
      <pre
        style={{
          backgroundColor: theme.codeBg,
          borderRadius: '16px',
          color: theme.codeColor,
          fontFamily: 'SFMono-Regular, Consolas, Liberation Mono, Menlo, monospace',
          fontSize: '14px',
          lineHeight: 1.45,
          margin: `${theme.paragraphGap}em 0`,
          overflow: 'auto',
          padding: '1em',
        }}
      >
        {children}
      </pre>
    ),
    code: ({ children }: { children?: ReactNode }) => (
      <code
        style={{
          backgroundColor: theme.soft,
          borderRadius: '8px',
          color: theme.accent,
          fontFamily: 'SFMono-Regular, Consolas, Liberation Mono, Menlo, monospace',
          padding: '0.12em 0.4em',
        }}
      >
        {children}
      </code>
    ),
    hr: () => <hr style={{ border: 'none', borderTop: `1px solid ${borderColor}`, margin: '1.5em 0' }} />,
    a: ({ children }: { children?: ReactNode }) => (
      <span
        style={{
          color: theme.accent,
          textDecoration: 'underline',
          textDecorationThickness: '2px',
          textUnderlineOffset: '3px',
        }}
      >
        {children}
      </span>
    ),
    img: ({ src = '', alt = '' }: { src?: string; alt?: string }) => (
      <img
        src={resolveImageSrc(src)}
        alt={alt}
        style={{
          borderRadius: '14px',
          display: 'block',
          height: 'auto',
          margin: '12px auto',
          maxWidth: '100%',
        }}
      />
    ),
    table: ({ children }: { children?: ReactNode }) => (
      <table
        style={{
          borderCollapse: 'collapse',
          borderSpacing: 0,
          margin: '16px 0',
          width: '100%',
        }}
      >
        {children}
      </table>
    ),
    th: ({ children }: { children?: ReactNode }) => (
      <th
        style={{
          backgroundColor: '#f6f8fa',
          border: '1px solid #dfe2e5',
          fontWeight: 700,
          padding: '8px 12px',
          textAlign: 'left',
        }}
      >
        {children}
      </th>
    ),
    td: ({ children }: { children?: ReactNode }) => (
      <td
        style={{
          border: '1px solid #dfe2e5',
          padding: '8px 12px',
          textAlign: 'left',
        }}
      >
        {children}
      </td>
    ),
  }
}

function buildHtmlFromMarkdown(
  markdown: string,
  theme: CopyThemeConfig,
  options: {
    transformUrl: (url: string) => string
    resolveImageSrc?: (source: string) => string
    layout: 'table' | 'block'
  }
) {
  const body = renderToStaticMarkup(
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      urlTransform={options.transformUrl}
      components={createCopyMarkdownComponents(theme, options.resolveImageSrc)}
    >
      {markdown}
    </ReactMarkdown>
  )

  if (options.layout === 'block') {
    return `
      <section
        style="max-width:100%;margin:0 auto;background-color:${theme.outerBackground};padding:${theme.outerPadding + 10}px;border-radius:${theme.outerRadius}px;"
      >
        <div
          style="background-color:${theme.contentBackground};border:1px solid ${hexToRgba(theme.accent, 0.08)};border-radius:${theme.contentRadius + 14}px;padding:18px;color:${theme.text};font-size:${theme.fontSize}px;line-height:1.85;"
        >
          ${body}
        </div>
      </section>
    `.trim()
  }

  return `
      <table
        role="presentation"
        width="100%"
        cellpadding="0"
        cellspacing="0"
        border="0"
        style="width:100%;border-collapse:collapse;background-color:${theme.outerBackground};margin:0 auto;"
      >
        <tr>
          <td
            style="padding:${theme.outerPadding + 10}px;background-color:${theme.outerBackground};border-radius:${theme.outerRadius}px;"
          >
            <table
              role="presentation"
              width="100%"
              cellpadding="0"
              cellspacing="0"
              border="0"
              style="width:100%;border-collapse:separate;border-spacing:0;background-color:${theme.contentBackground};border:1px solid ${hexToRgba(theme.accent, 0.08)};border-radius:${theme.contentRadius + 14}px;margin:0 auto;"
            >
              <tr>
                <td
                  style="padding:18px;background-color:${theme.contentBackground};border-radius:${theme.contentRadius + 14}px;color:${theme.text};font-size:${theme.fontSize}px;line-height:1.85;"
                >
                  ${body}
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    `.trim()
}

export function buildCopyHtmlFromMarkdown(markdown: string, theme: CopyThemeConfig) {
  return buildHtmlFromMarkdown(markdown, theme, {
    transformUrl: (url) => transformMarkdownPreviewUrl(url),
    resolveImageSrc: (source) => toPreviewImageSrc(source),
    layout: 'table',
  })
}

export function buildPublishHtmlFromMarkdown(markdown: string, theme: CopyThemeConfig) {
  return buildHtmlFromMarkdown(markdown, theme, {
    transformUrl: (url) => url,
    resolveImageSrc: (source) => source,
    layout: 'table',
  })
}
