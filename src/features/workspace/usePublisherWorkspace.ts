import {
  useDeferredValue,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react'

import {
  buildCopyThemeConfig,
  buildPreviewVars,
  getSystemThemePreset,
} from './publisherConfig'
import {
  buildCopyHtmlFromMarkdown,
  buildPublishHtmlFromMarkdown,
  hasLocalMarkdownImages,
  hydrateCopyHtml,
  hydrateCopyHtmlWithOptions,
} from './previewCopy'

import type {
  AdvancedIllustrationStyle,
  IllustrationAspectRatio,
  AdvancedIllustrationType,
  BasicIllustrationStyle,
  CoverStylePreset,
  IllustrationGallery,
  IllustrationDensity,
  IllustrationMode,
  IllustrationSectionMode,
  IllustrationTaskStatus,
  PreviewCustomization,
  WorkspaceState,
} from '../../types/contracts'

type PublisherBusy = 'check' | 'publish' | null
type CopyBusyKind = 'markdown' | 'preview' | null
type IllustrationTaskTarget = 'article' | 'cover' | null

interface UsePublisherWorkspaceArgs {
  workspace: WorkspaceState | null
  setWorkspace: Dispatch<SetStateAction<WorkspaceState | null>>
}

function extractH1Title(markdown: string) {
  const match = markdown.match(/^#\s+(.+)$/m)
  return match ? match[1].trim() : ''
}

function extractCoverSeed(markdown: string) {
  const stripped = markdown
    .replace(/^---[\s\S]*?---\s*/m, '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`\n]+`/g, ' ')
    .replace(/!\[[^\]]*]\([^)]+\)/g, ' ')
    .replace(/\[[^\]]+]\([^)]+\)/g, ' ')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*>+\s?/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
  return stripped.slice(0, 320)
}

function extractFirstMarkdownImage(markdown: string) {
  const stripped = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`\n]+`/g, ' ')
  const match = stripped.match(/!\[[^\]]*]\(([^)\s]+)(?:\s+"[^"]*")?\)/)
  return match ? match[1].trim() : ''
}

export function usePublisherWorkspace({
  workspace,
  setWorkspace,
}: UsePublisherWorkspaceArgs) {
  const [previewHtml, setPreviewHtml] = useState('')
  const [previewError, setPreviewError] = useState('')
  const [previewFallbackReason, setPreviewFallbackReason] = useState('')
  const [previewBusy, setPreviewBusy] = useState(false)
  const [copyBusyKind, setCopyBusyKind] = useState<CopyBusyKind>(null)
  const [markdownCopyStatus, setMarkdownCopyStatus] = useState('')
  const [previewCopyStatus, setPreviewCopyStatus] = useState('')
  const [mobilePreview, setMobilePreview] = useState(true)

  const [publisherMessage, setPublisherMessage] = useState('')
  const [publisherBusy, setPublisherBusy] = useState<PublisherBusy>(null)
  const [checkResultMessage, setCheckResultMessage] = useState('')

  const [illustrationBusy, setIllustrationBusy] = useState(false)
  const [illustrationMode, setIllustrationMode] = useState<IllustrationMode>('basic')
  const [illustrationStyle, setIllustrationStyle] = useState<BasicIllustrationStyle>('blueprint')
  const [illustrationAdvancedType, setIllustrationAdvancedType] = useState<AdvancedIllustrationType>('auto')
  const [illustrationAdvancedStyle, setIllustrationAdvancedStyle] = useState<AdvancedIllustrationStyle>('auto')
  const [illustrationDensity, setIllustrationDensity] = useState<IllustrationDensity>('per-section')
  const [illustrationMessage, setIllustrationMessage] = useState('')
  const [illustrationSectionMode, setIllustrationSectionMode] = useState<IllustrationSectionMode>('h2-h3')
  const [illustrationMaxImages, setIllustrationMaxImages] = useState('12')
  const [illustrationStatus, setIllustrationStatus] = useState<IllustrationTaskStatus | null>(null)
  const [illustrationGallery, setIllustrationGallery] = useState<IllustrationGallery[]>([])
  const [galleryBusy, setGalleryBusy] = useState(false)
  const [coverIllustrationBusy, setCoverIllustrationBusy] = useState(false)
  const [coverIllustrationMessage, setCoverIllustrationMessage] = useState('')
  const [coverIllustrationAspectRatio, setCoverIllustrationAspectRatio] = useState<IllustrationAspectRatio>('16:9')
  const [coverStylePreset, setCoverStylePreset] = useState<CoverStylePreset>('auto')

  const previewCopyTargetRef = useRef<HTMLDivElement | null>(null)
  const markdownCopyTimerRef = useRef<number | null>(null)
  const previewCopyTimerRef = useRef<number | null>(null)
  const illustrationTaskTargetRef = useRef<IllustrationTaskTarget>(null)
  const wasIllustrationRunningRef = useRef(false)
  const deferredMarkdown = useDeferredValue(workspace?.markdown || '')

  const updateWorkspace = (patch: Partial<WorkspaceState>) => {
    setWorkspace((current) => (current ? { ...current, ...patch } : current))
  }

  const updateCustomization = (patch: Partial<PreviewCustomization>) => {
    if (!workspace) return
    updateWorkspace({
      previewCustomization: {
        ...workspace.previewCustomization,
        ...patch,
      },
    })
  }

  useEffect(() => {
    return () => {
      if (markdownCopyTimerRef.current) {
        window.clearTimeout(markdownCopyTimerRef.current)
      }
      if (previewCopyTimerRef.current) {
        window.clearTimeout(previewCopyTimerRef.current)
      }
    }
  }, [])

  const setTimedCopyStatus = (kind: Exclude<CopyBusyKind, null>, message: string) => {
    if (kind === 'markdown') {
      if (markdownCopyTimerRef.current) {
        window.clearTimeout(markdownCopyTimerRef.current)
      }
      setMarkdownCopyStatus(message)
      markdownCopyTimerRef.current = window.setTimeout(() => setMarkdownCopyStatus(''), 2600)
      return
    }

    if (previewCopyTimerRef.current) {
      window.clearTimeout(previewCopyTimerRef.current)
    }
    setPreviewCopyStatus(message)
    previewCopyTimerRef.current = window.setTimeout(() => setPreviewCopyStatus(''), 2600)
  }

  useEffect(() => {
    if (!workspace) return
    const markdownHasLocalImages = hasLocalMarkdownImages(workspace.markdown)
    setPreviewBusy(false)
    setPreviewHtml('')
    setPreviewError('')
    setPreviewFallbackReason(
      markdownHasLocalImages
        ? '当前 Markdown 包含本地图床图片，预览已自动切换为本地模式以显示这些图片。'
        : '当前使用本地渲染预览，主题与微调会实时生效。'
    )
  }, [workspace])

  useEffect(() => {
    let active = true

    const poll = async () => {
      const status = await window.appApi.illustration.getStatus()
      if (!active) return
      setIllustrationStatus(status)

      const justFinished = wasIllustrationRunningRef.current && !status.running
      if (justFinished) {
        if (illustrationTaskTargetRef.current === 'cover') {
          const coverImage = extractFirstMarkdownImage(status.updatedMarkdown || '')
          if (coverImage) {
            updateWorkspace({ cover: coverImage })
            setCoverIllustrationMessage('封面配图已生成，并回填到封面字段。')
          } else {
            setCoverIllustrationMessage(status.message || '封面配图已结束，但未找到可用图片。')
          }
          setCoverIllustrationBusy(false)
        } else if (status.updatedMarkdown && status.updatedMarkdown !== workspace?.markdown) {
          updateWorkspace({ markdown: status.updatedMarkdown })
        }
        illustrationTaskTargetRef.current = null
      }

      wasIllustrationRunningRef.current = status.running
    }

    void poll()
    const timer = window.setInterval(() => void poll(), 1200)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [workspace?.markdown])

  useEffect(() => {
    if (!workspace) return
    let active = true

    const loadGallery = async () => {
      const result = await window.appApi.illustration.listGallery({
        title: workspace.title,
        markdown: workspace.markdown,
      })
      if (active && result.data) {
        setIllustrationGallery(result.data)
      }
    }

    void loadGallery()
    return () => {
      active = false
    }
  }, [workspace?.markdown, workspace?.title])

  const applySystemTheme = (themeKey: string) => {
    if (workspace) {
      updateWorkspace({
        previewThemeKey: themeKey,
        previewCustomization: {
          ...workspace.previewCustomization,
          // Keep subheading color following selected system theme.
          subheadingBackground: '',
        },
      })
    } else {
      updateWorkspace({
        previewThemeKey: themeKey,
      })
    }
    setPublisherMessage(`已切换到系统主题「${getSystemThemePreset(themeKey).name}」，当前显示本地实时预览。`)
  }

  const chooseMarkdownFile = async () => {
    const result = await window.appApi.system.chooseMarkdownFile()
    if (!result.success || !result.data) return
    updateWorkspace({
      markdown: result.data.content,
    })
  }

  const checkIpAndMeta = async () => {
    if (!workspace) return
    setPublisherBusy('check')
    const result = await window.appApi.publisher.checkIpAndMeta({
      markdown: workspace.markdown,
      title: workspace.title,
      author: workspace.author,
      cover: workspace.cover,
    })
    setPublisherBusy(null)
    setCheckResultMessage(result.message)
    updateWorkspace({
      title: result.title,
      author: result.author,
      cover: result.cover,
    })
  }

  const publishCurrentDraft = async () => {
    if (!workspace) return
    setPublisherBusy('publish')
    const copyTheme = buildCopyThemeConfig(workspace.previewThemeKey, workspace.previewCustomization)
    let publishHtml = ''

    try {
      publishHtml = await hydrateCopyHtmlWithOptions(buildCopyHtmlFromMarkdown(workspace.markdown, copyTheme), {
        imageMode: 'source',
      })
    } catch {
      publishHtml = buildPublishHtmlFromMarkdown(workspace.markdown, copyTheme)
    }

    const result = await window.appApi.publisher.publishDraft({
      markdown: workspace.markdown,
      title: workspace.title,
      author: workspace.author,
      cover: workspace.cover,
      html: publishHtml,
      previewThemeKey: workspace.previewThemeKey,
      previewCustomization: workspace.previewCustomization,
    })
    setPublisherBusy(null)
    setPublisherMessage(result.message)
  }

  const runIllustration = async () => {
    if (!workspace?.markdown.trim()) {
      setIllustrationMessage('当前没有 Markdown 内容，无法自动配图。')
      return
    }

    setIllustrationBusy(true)
    illustrationTaskTargetRef.current = 'article'
    setCoverIllustrationBusy(false)
    setCoverIllustrationMessage('')
    const maxImagesNumber = Number(illustrationMaxImages)
    const result = await window.appApi.illustration.startTask({
      markdown: workspace.markdown,
      title: workspace.title,
      target: 'article',
      mode: illustrationMode,
      style: illustrationStyle,
      provider: 'auto',
      sectionMode: illustrationSectionMode,
      maxImages: Number.isFinite(maxImagesNumber) && maxImagesNumber > 0 ? maxImagesNumber : null,
      advanced:
        illustrationMode === 'advanced'
          ? {
              type: illustrationAdvancedType,
              density: illustrationDensity,
              style: illustrationAdvancedStyle,
            }
          : undefined,
    })
    setIllustrationBusy(false)
    setIllustrationMessage(result.message)
    if (result.data) setIllustrationStatus(result.data)
  }

  const runCoverIllustration = async () => {
    if (!workspace) return

    if (illustrationStatus?.running) {
      setCoverIllustrationMessage('当前有配图任务正在运行，请稍后再试封面配图。')
      return
    }

    const title = workspace.title.trim() || extractH1Title(workspace.markdown) || '未命名文章'
    const seed = extractCoverSeed(workspace.markdown) || title
    const coverMarkdown = `# ${title}\n\n## 封面图\n${seed}\n`

    illustrationTaskTargetRef.current = 'cover'
    setCoverIllustrationBusy(true)
    setCoverIllustrationMessage('正在生成封面配图...')
    setIllustrationMessage('')

    try {
      const result = await window.appApi.illustration.startTask({
        markdown: coverMarkdown,
        target: 'cover',
        coverStylePreset,
        title,
        mode: illustrationMode,
        style: illustrationStyle,
        provider: 'auto',
        sectionMode: 'h2-only',
        aspectRatio: coverIllustrationAspectRatio,
        maxImages: 1,
        advanced:
          illustrationMode === 'advanced'
            ? {
                type: illustrationAdvancedType,
                density: 'minimal',
                style: illustrationAdvancedStyle,
              }
            : undefined,
      })

      if (!result.success) {
        illustrationTaskTargetRef.current = null
        setCoverIllustrationBusy(false)
        setCoverIllustrationMessage(result.message)
      } else {
        setCoverIllustrationMessage(result.message || '封面配图任务已启动。')
      }

      if (result.data) setIllustrationStatus(result.data)
    } catch (error) {
      illustrationTaskTargetRef.current = null
      setCoverIllustrationBusy(false)
      setCoverIllustrationMessage(error instanceof Error ? error.message : '封面配图启动失败。')
    }
  }

  const retryFailedIllustrations = async () => {
    setIllustrationBusy(true)
    illustrationTaskTargetRef.current = 'article'
    setCoverIllustrationBusy(false)
    setCoverIllustrationMessage('')
    const result = await window.appApi.illustration.retryFailed()
    setIllustrationBusy(false)
    setIllustrationMessage(result.message)
    if (result.data) setIllustrationStatus(result.data)
  }

  const syncGallery = async (folderPath: string) => {
    if (!workspace) return
    setGalleryBusy(true)
    const result = await window.appApi.illustration.syncGalleryToMarkdown({
      markdown: workspace.markdown,
      folderPath,
    })
    setGalleryBusy(false)
    setIllustrationMessage(result.message)
    if (result.data?.updatedMarkdown) {
      updateWorkspace({ markdown: result.data.updatedMarkdown })
    }
  }

  const copyPreviewToClipboard = async () => {
    if (!workspace) return
    const target = previewCopyTargetRef.current
    if (!target) {
      setTimedCopyStatus('preview', '当前没有可复制的公众号 HTML 预览内容。')
      return
    }

    if (copyBusyKind) return
    setCopyBusyKind('preview')
    const text = target.innerText || target.textContent || ''
    let html = ''

    try {
      const copyTheme = buildCopyThemeConfig(workspace.previewThemeKey, workspace.previewCustomization)
      html = await hydrateCopyHtml(buildCopyHtmlFromMarkdown(workspace.markdown, copyTheme))

      if (navigator.clipboard && 'write' in navigator.clipboard && 'ClipboardItem' in window) {
        const blob = new Blob([html], { type: 'text/html' })
        await navigator.clipboard.write([
          new ClipboardItem({
            'text/html': blob,
          }),
        ])
        setTimedCopyStatus('preview', '公众号 HTML 已复制，可直接粘贴到公众号编辑器。')
      } else {
        const result = await window.appApi.system.copyRichContent({ html, text })
        setTimedCopyStatus('preview', result.message)
      }
    } catch (error) {
      const fallback = await window.appApi.system.copyRichContent({ html, text })
      setTimedCopyStatus('preview', fallback.success ? fallback.message : error instanceof Error ? error.message : '公众号 HTML 复制失败')
    } finally {
      setCopyBusyKind(null)
    }
  }

  const copyMarkdownToClipboard = async () => {
    if (!workspace?.markdown.trim()) {
      setTimedCopyStatus('markdown', '当前没有可复制的 Markdown 内容。')
      return
    }

    if (copyBusyKind) return
    setCopyBusyKind('markdown')
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(workspace.markdown)
      } else {
        const textarea = document.createElement('textarea')
        textarea.value = workspace.markdown
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.focus()
        textarea.select()
        document.execCommand('copy')
        document.body.removeChild(textarea)
      }
      setTimedCopyStatus('markdown', 'Markdown 已复制。')
    } catch (error) {
      setTimedCopyStatus('markdown', error instanceof Error ? error.message : '澶嶅埗 Markdown 澶辫触')
    } finally {
      setCopyBusyKind(null)
    }
  }

  const previewVars = workspace ? buildPreviewVars(workspace.previewThemeKey, workspace.previewCustomization) : undefined
  const currentThemeName = workspace
    ? getSystemThemePreset(workspace.previewThemeKey).name
    : '系统主题'

  return {
    previewHtml,
    previewError,
    previewFallbackReason,
    previewBusy,
    copyBusyKind,
    markdownCopyStatus,
    previewCopyStatus,
    mobilePreview,
    publisherMessage,
    publisherBusy,
    checkResultMessage,
    illustrationBusy,
    illustrationMode,
    illustrationStyle,
    illustrationAdvancedType,
    illustrationAdvancedStyle,
    illustrationDensity,
    illustrationMessage,
    illustrationSectionMode,
    illustrationMaxImages,
    illustrationStatus,
    illustrationGallery,
    galleryBusy,
    coverIllustrationBusy,
    coverIllustrationMessage,
    coverIllustrationAspectRatio,
    coverStylePreset,
    previewCopyTargetRef,
    deferredMarkdown,
    previewVars,
    currentThemeName,
    copyBusy: Boolean(copyBusyKind),
    setMobilePreview,
    setIllustrationMode,
    setIllustrationStyle,
    setIllustrationAdvancedType,
    setIllustrationAdvancedStyle,
    setIllustrationDensity,
    setIllustrationSectionMode,
    setIllustrationMaxImages,
    setCoverIllustrationAspectRatio,
    setCoverStylePreset,
    updateCustomization,
    applySystemTheme,
    chooseMarkdownFile,
    checkIpAndMeta,
    publishCurrentDraft,
    runIllustration,
    runCoverIllustration,
    retryFailedIllustrations,
    syncGallery,
    copyPreviewToClipboard,
    copyMarkdownToClipboard,
  }
}

