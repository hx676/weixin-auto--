import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'
import { randomUUID } from 'node:crypto'

import type {
  OperationResult,
  PublishCheckResult,
  PublishDraftResult,
  PreviewCustomization,
  RenderPreviewResult,
  ThemeInfo,
} from '../../src/types/contracts'
import { DEFAULT_PREVIEW_CUSTOMIZATION, buildCopyThemeConfig } from '../../src/features/workspace/publisherConfig'
import { buildPublishHtmlFromMarkdown } from '../../src/features/workspace/previewCopy'
import { getSkillPaths, getTempRoot } from '../utils/app-paths'
import { runCommand, extractJsonObject } from '../utils/command'
import { pushLog } from '../utils/logger'
import { readEnvFile } from '../utils/env-files'

const DEFAULT_API_URL = 'https://feishu2weixin.maolai.cc'
const FALLBACK_COVER = 'https://zaowu-pic.maolai.cc/uploads/1774501229309-Image_55.jpg'

function extractTitle(markdown: string) {
  const match = markdown.match(/^#\s+(.+)$/m)
  return match ? match[1].trim() : ''
}

function extractFirstImage(markdown: string) {
  const stripped = markdown
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`\n]+`/g, '')
  const match = stripped.match(/!\[.*?\]\(((?:https?:\/\/|\.{0,2}\/)[^)]+)\)/)
  return match ? match[1].trim() : ''
}

async function createTempMarkdown(markdown: string) {
  const tempRoot = getTempRoot()
  await mkdir(tempRoot, { recursive: true })
  const filePath = join(tempRoot, `publisher-${randomUUID()}.md`)
  await writeFile(filePath, markdown, 'utf-8')
  return filePath
}

async function createTempHtml(html: string) {
  const tempRoot = getTempRoot()
  await mkdir(tempRoot, { recursive: true })
  const filePath = join(tempRoot, `publisher-${randomUUID()}.html`)
  await writeFile(filePath, html, 'utf-8')
  return filePath
}

async function removeTempFile(filePath: string) {
  if (!existsSync(filePath)) return
  await unlink(filePath)
}

async function getPublisherRuntime() {
  const paths = getSkillPaths()
  const { values } = await readEnvFile(paths.publisherEnvPath)
  const apiBase = (values.API_URL || DEFAULT_API_URL).replace(/\/$/, '')

  return {
    paths,
    env: values,
    apiBase,
  }
}

function buildMetadata(markdown: string, env: Record<string, string>, overrides?: { title?: string; author?: string; cover?: string }) {
  const title =
    overrides?.title?.trim() ||
    extractTitle(markdown) ||
    '未命名文章'

  const author =
    overrides?.author?.trim() ||
    env.AUTHOR_NAME?.trim() ||
    ''

  const cover =
    overrides?.cover?.trim() ||
    extractFirstImage(markdown) ||
    env.WECHAT_DEFAULT_COVER?.trim() ||
    FALLBACK_COVER

  return { title, author, cover }
}

function parseInlineStyle(styleText: string) {
  const styleMap: Record<string, string> = {}
  for (const rawPart of styleText.split(';')) {
    const part = rawPart.trim()
    if (!part) continue
    const index = part.indexOf(':')
    if (index <= 0) continue
    const key = part.slice(0, index).trim().toLowerCase()
    const value = part.slice(index + 1).trim()
    if (!key || !value) continue
    styleMap[key] = value
  }
  return styleMap
}

function readStyleAttr(attrs: string) {
  const match = attrs.match(/\bstyle=(['"])([\s\S]*?)\1/i)
  return match ? match[2] : ''
}

function stripOuterParagraph(html: string) {
  return html
    .replace(/^\s*<p\b[^>]*>/i, '')
    .replace(/<\/p>\s*$/i, '')
    .trim()
}

function isBlankHtml(html: string) {
  return !html.replace(/<br\s*\/?>/gi, '').replace(/&nbsp;/gi, '').trim()
}

function normalizeListHtmlForWechat(html: string) {
  const normalizeUnorderedLists = (input: string) =>
    input.replace(/<ul\b([^>]*)>([\s\S]*?)<\/ul>/gi, (full, ulAttrs, ulInner) => {
      const liMatches = Array.from(ulInner.matchAll(/<li\b([^>]*)>([\s\S]*?)<\/li>/gi)) as RegExpMatchArray[]
      if (liMatches.length === 0) return full

      const ulStyle = parseInlineStyle(readStyleAttr(ulAttrs))
      const margin = ulStyle.margin || '1em 0'
      const lineHeight = ulStyle['line-height'] || '1.85'
      const color = ulStyle.color || '#1f2937'
      const indent = ulStyle['padding-left'] || '2em'

      const rows = liMatches
        .map((match) => {
          const liAttrs = match[1] || ''
          const liInner = match[2] || ''
          const liStyle = parseInlineStyle(readStyleAttr(liAttrs))
          const itemMargin = liStyle.margin || '0.35em 0'
          const content = stripOuterParagraph(liInner)
          if (isBlankHtml(content)) return ''
          return `<p style="margin:${itemMargin};padding-left:${indent};text-indent:-0.9em;color:${color};line-height:${lineHeight};">&#8226; ${content}</p>`
        })
        .filter(Boolean)
        .join('')

      if (!rows) return ''
      return `<section style="margin:${margin};">${rows}</section>`
    })

  const normalizeOrderedLists = (input: string) =>
    input.replace(/<ol\b([^>]*)>([\s\S]*?)<\/ol>/gi, (full, olAttrs, olInner) => {
      const liMatches = Array.from(olInner.matchAll(/<li\b([^>]*)>([\s\S]*?)<\/li>/gi)) as RegExpMatchArray[]
      if (liMatches.length === 0) return full

      const olStyle = parseInlineStyle(readStyleAttr(olAttrs))
      const margin = olStyle.margin || '1em 0'
      const lineHeight = olStyle['line-height'] || '1.85'
      const color = olStyle.color || '#1f2937'
      const indent = olStyle['padding-left'] || '2em'

      const rows = liMatches
        .map((match, index) => {
          const liAttrs = match[1] || ''
          const liInner = match[2] || ''
          const liStyle = parseInlineStyle(readStyleAttr(liAttrs))
          const itemMargin = liStyle.margin || '0.35em 0'
          const content = stripOuterParagraph(liInner)
          if (isBlankHtml(content)) return ''
          return `<p style="margin:${itemMargin};padding-left:${indent};text-indent:-1.1em;color:${color};line-height:${lineHeight};">${index + 1}. ${content}</p>`
        })
        .filter(Boolean)
        .join('')

      if (!rows) return ''
      return `<section style="margin:${margin};">${rows}</section>`
    })

  return normalizeOrderedLists(normalizeUnorderedLists(html))
}

export async function renderPreview(markdown: string, themeIdOverride?: string): Promise<RenderPreviewResult> {
  const { env, apiBase } = await getPublisherRuntime()
  const account = env.ACCOUNT?.trim()
  const themeId = themeIdOverride?.trim() || env.THEME_ID?.trim()

  if (!account || !themeId) {
    return {
      success: false,
      fallbackReason: '缺少 ACCOUNT 或 THEME_ID，已回退到本地 Markdown 预览。',
    }
  }

  try {
    const response = await fetch(`${apiBase}/api/skill`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Account': account,
        'X-Theme-Id': themeId,
      },
      body: JSON.stringify({
        action: 'render',
        markdown,
      }),
    })

    if (!response.ok) {
      return {
        success: false,
        error: `主题渲染失败，HTTP ${response.status}`,
      }
    }

    const data = (await response.json()) as { success?: boolean; html?: string; error?: string }
    if (!data.success || !data.html) {
      return {
        success: false,
        error: data.error || '主题渲染返回空内容',
      }
    }

    return {
      success: true,
      html: data.html,
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : '主题渲染失败',
    }
  }
}

export async function syncThemes(): Promise<OperationResult<ThemeInfo[]>> {
  const { paths, env } = await getPublisherRuntime()
  if (!env.ACCOUNT?.trim()) {
    return {
      success: false,
      message: '请先在配置中心填写并保存 ACCOUNT。',
    }
  }

  pushLog('publisher', '开始同步主题列表')
  const result = await runCommand('node', [paths.publisherThemesScriptPath], {
    cwd: paths.publisherDir,
  })
  const rawText = `${result.stdout}\n${result.stderr}`.trim()

  if (result.exitCode !== 0) {
    const parsed = extractJsonObject(rawText)
    return {
      success: false,
      message: String(parsed?.message || rawText || '主题同步失败'),
    }
  }

  const lines = result.stdout.split(/\r?\n/)
  const themes: ThemeInfo[] = []
  let currentName = ''

  for (const line of lines) {
    const nameMatch = line.match(/^\s*\d+\.\s*(.+)$/)
    if (nameMatch) {
      currentName = nameMatch[1].trim()
      continue
    }

    const idMatch = line.match(/ID：(.+)$/)
    if (idMatch && currentName) {
      themes.push({
        name: currentName,
        id: idMatch[1].trim(),
      })
      currentName = ''
    }
  }

  pushLog('publisher', `主题同步完成，共 ${themes.length} 个主题`)

  return {
    success: true,
    message: themes.length ? `已同步 ${themes.length} 个主题。` : '该账号暂无已保存主题。',
    data: themes,
  }
}

export async function checkIpAndMeta(payload: {
  markdown: string
  title?: string
  author?: string
  cover?: string
}): Promise<PublishCheckResult> {
  const { paths, env } = await getPublisherRuntime()
  const metadata = buildMetadata(payload.markdown, env, payload)
  const tempFile = await createTempMarkdown(payload.markdown)
  let shouldCleanup = true

  pushLog('publisher', `开始检查 IP 白名单，临时文件：${basename(tempFile)}`)

  try {
    const result = await runCommand('node', [paths.publisherScriptPath, '--file', tempFile], {
      cwd: paths.publisherDir,
    })
    const parsed = extractJsonObject(result.stdout) || extractJsonObject(result.stderr)

    if (!parsed) {
      return {
        success: false,
        message: '检查 IP 失败，未能解析脚本返回值。',
        ...metadata,
      }
    }

    return {
      success: true,
      ip: typeof parsed.ip === 'string' ? parsed.ip : '',
      message: String(parsed.message || '请确认白名单配置。'),
      ...metadata,
    }
  } catch (error) {
    shouldCleanup = false
    pushLog('publisher', `检查 IP 失败，保留临时文件：${tempFile}`)
    return {
      success: false,
      message: error instanceof Error ? error.message : '检查 IP 失败',
      ...metadata,
    }
  } finally {
    if (shouldCleanup) {
      await removeTempFile(tempFile)
    }
  }
}

export async function publishDraft(payload: {
  markdown: string
  title?: string
  author?: string
  cover?: string
  html?: string
  previewThemeKey?: string
  previewCustomization?: PreviewCustomization
}): Promise<PublishDraftResult> {
  const { paths } = await getPublisherRuntime()
  const tempFile = await createTempMarkdown(payload.markdown)
  const themeKey = payload.previewThemeKey?.trim() || 'tech-blue'
  const customization: PreviewCustomization = {
    ...DEFAULT_PREVIEW_CUSTOMIZATION,
    ...(payload.previewCustomization || {}),
  }
  const themedHtml =
    payload.html?.trim() ||
    buildPublishHtmlFromMarkdown(payload.markdown, buildCopyThemeConfig(themeKey, customization))
  const normalizedHtml = normalizeListHtmlForWechat(themedHtml)
  const tempHtmlFile = await createTempHtml(normalizedHtml)
  const args = [paths.publisherScriptPath, '--file', tempFile, '--html-file', tempHtmlFile, '--confirmed']
  let shouldCleanup = true

  if (payload.title?.trim()) {
    args.push('--title', payload.title.trim())
  }
  if (payload.author?.trim()) {
    args.push('--author', payload.author.trim())
  }
  if (payload.cover?.trim()) {
    args.push('--cover', payload.cover.trim())
  }

  pushLog('publisher', `开始推送草稿，临时文件：${basename(tempFile)}`)

  try {
    const result = await runCommand('node', args, {
      cwd: paths.publisherDir,
    })

    const parsed =
      extractJsonObject(result.stdout) ||
      extractJsonObject(result.stderr) ||
      {}

    if (result.exitCode !== 0) {
      shouldCleanup = false
      pushLog('publisher', `推送草稿失败：${String(parsed.message || result.stderr || '未知错误')}`)
      return {
        success: false,
        message: String(parsed.message || result.stderr || '推送草稿失败'),
        raw: parsed,
      }
    }

    pushLog('publisher', '推送草稿成功')
    return {
      success: true,
      message: String(parsed.message || '草稿已推送成功'),
      mediaId: typeof parsed.media_id === 'string' ? parsed.media_id : undefined,
      title: typeof parsed.title === 'string' ? parsed.title : payload.title,
      raw: parsed,
    }
  } catch (error) {
    shouldCleanup = false
    pushLog('publisher', `推送草稿异常，保留临时文件：${tempFile}`)
    return {
      success: false,
      message: error instanceof Error ? error.message : '推送草稿失败',
    }
  } finally {
    if (shouldCleanup) {
      await removeTempFile(tempFile)
      await removeTempFile(tempHtmlFile)
    }
  }
}

export async function loadSampleMarkdown() {
  const { paths } = await getPublisherRuntime()
  const samplePath = join(paths.publisherDir, 'test_article2.md')
  if (!existsSync(samplePath)) return ''
  return readFile(samplePath, 'utf-8')
}

export function inferSuggestedMarkdownName(title: string) {
  const safeTitle = title.trim().replace(/[<>:"/\\|?*\u0000-\u001F]/g, '-')
  return `${safeTitle || 'article'}.md`
}

export function inferMarkdownTitleFromPath(filePath: string) {
  return basename(filePath, extname(filePath))
}

export function resolveCoverSource(markdown: string, explicitCover: string, defaultCover: string) {
  return explicitCover || extractFirstImage(markdown) || defaultCover || FALLBACK_COVER
}

export function resolveAuthorValue(explicitAuthor: string, defaultAuthor: string) {
  return explicitAuthor || defaultAuthor
}

export function resolveMarkdownDirectory(filePath: string) {
  return dirname(filePath)
}
