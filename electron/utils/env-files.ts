import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname } from 'node:path'

const PLACEHOLDER_PATTERN = /^(your_|你的|xxx|example|placeholder)/i

export const PUBLISHER_ENV_KEYS = [
  'ACCOUNT',
  'THEME_ID',
  'API_URL',
  'AUTHOR_NAME',
  'WECHAT_APP_ID',
  'WECHAT_APP_SECRET',
  'WECHAT_DEFAULT_COVER',
] as const

export const WATCH_ENV_KEYS = [
  'WECHAT_TOKEN',
  'WECHAT_COOKIE',
  'WECHAT_FAKEID',
  'WECHAT_NICKNAME',
  'WECHAT_EXPIRE_TIME',
  'RATE_LIMIT_GLOBAL',
  'RATE_LIMIT_PER_IP',
  'RATE_LIMIT_ARTICLE_INTERVAL',
  'WEBHOOK_URL',
  'WEBHOOK_NOTIFICATION_INTERVAL',
  'RSS_POLL_INTERVAL',
  'ARTICLES_PER_POLL',
  'RSS_FETCH_FULL_CONTENT',
  'PROXY_URLS',
  'SITE_URL',
  'PORT',
  'HOST',
  'DEBUG',
] as const

export const IMAGE_ENV_KEYS = [
  'GRSAI_API_KEY',
  'GRSAI_BASE_URL',
  'GRSAI_IMAGE_MODEL',
  'GOOGLE_API_KEY',
  'GEMINI_API_KEY',
  'GOOGLE_IMAGE_MODEL',
  'OPENAI_API_KEY',
  'OPENAI_IMAGE_MODEL',
  'DASHSCOPE_API_KEY',
  'DASHSCOPE_IMAGE_MODEL',
  'COMIC_UPLOAD_ENDPOINT',
  'COMIC_UPLOAD_BEARER_TOKEN',
] as const

export async function readEnvFile(filePath: string) {
  if (!existsSync(filePath)) {
    return {
      raw: '',
      values: {} as Record<string, string>,
    }
  }

  const raw = await readFile(filePath, 'utf-8')
  const values: Record<string, string> = {}

  for (const line of raw.split(/\r?\n/)) {
    const match = line.match(/^\s*([^#=\s][^=]*?)\s*=\s*(.*?)\s*$/)
    if (!match) continue
    values[match[1]] = match[2]
  }

  return { raw, values }
}

export function isConfigured(value: string | undefined) {
  if (!value) return false
  const trimmed = value.trim()
  if (!trimmed) return false
  return !PLACEHOLDER_PATTERN.test(trimmed)
}

export async function updateEnvFile(
  filePath: string,
  updates: Record<string, string>,
  allowedKeys: readonly string[]
) {
  const { raw } = await readEnvFile(filePath)
  const lines = raw ? raw.split(/\r?\n/) : []
  const touched = new Set<string>()

  const nextLines = lines.map((line) => {
    const match = line.match(/^\s*([^#=\s][^=]*?)\s*=\s*(.*?)\s*$/)
    if (!match) return line
    const key = match[1]
    if (!allowedKeys.includes(key) || !(key in updates)) return line
    touched.add(key)
    return `${key}=${updates[key] ?? ''}`
  })

  for (const key of allowedKeys) {
    if (!(key in updates) || touched.has(key)) continue
    nextLines.push(`${key}=${updates[key] ?? ''}`)
  }

  await mkdir(dirname(filePath), { recursive: true })
  await writeFile(filePath, nextLines.join('\n'), 'utf-8')
}

export async function readMergedEnvFiles(filePaths: string[]) {
  const merged: Record<string, string> = {}

  for (const filePath of filePaths) {
    const { values } = await readEnvFile(filePath)
    Object.assign(merged, values)
  }

  return merged
}
