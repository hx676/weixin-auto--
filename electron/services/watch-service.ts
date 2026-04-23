import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'

import type {
  OperationResult,
  WatchArticleDetail,
  WatchArticleListItem,
  WatchLoginStatus,
  WatchPollStatus,
  WatchScanStatus,
  WatchSearchAccount,
  WatchServiceStatus,
  WatchSubscription,
} from '../../src/types/contracts'
import { getRuntimeRoot, getSkillPaths } from '../utils/app-paths'
import { runCommand } from '../utils/command'
import { readEnvFile } from '../utils/env-files'
import { pushLog } from '../utils/logger'
import { ensureManagedVenv } from '../utils/python-runtime'
import { getEnvironmentStatus } from './fetcher-service'

const MAX_SERVICE_LOGS = 240

let managedProcess: ChildProcessWithoutNullStreams | null = null
let serviceLogs: string[] = []
let loginCookieJar = new Map<string, string>()
let currentSessionId = ''

function appendServiceLog(message: string) {
  const line = `[${new Date().toLocaleTimeString('zh-CN', { hour12: false })}] ${message}`
  serviceLogs = [line, ...serviceLogs].slice(0, MAX_SERVICE_LOGS)
  pushLog('watch', message)
}

function readSetCookies(headers: Headers) {
  const getter = headers as Headers & { getSetCookie?: () => string[] }
  return getter.getSetCookie?.() ?? []
}

function mergeCookiesFromHeaders(headers: Headers) {
  for (const cookie of readSetCookies(headers)) {
    const [pair] = cookie.split(';')
    const separator = pair.indexOf('=')
    if (separator <= 0) continue
    const key = pair.slice(0, separator).trim()
    const value = pair.slice(separator + 1).trim()
    loginCookieJar.set(key, value)
  }
}

function getCookieHeader() {
  return [...loginCookieJar.entries()]
    .map(([key, value]) => `${key}=${value}`)
    .join('; ')
}

async function getServiceBaseUrl() {
  const { watchEnvPath } = getSkillPaths()
  const { values } = await readEnvFile(watchEnvPath)
  const port = values.PORT?.trim() || '5000'
  return `http://127.0.0.1:${port}`
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
  withCookies = false
): Promise<{ ok: boolean; status: number; data: T; headers: Headers }> {
  const baseUrl = await getServiceBaseUrl()
  const headers = new Headers(init.headers)
  if (withCookies) {
    const cookie = getCookieHeader()
    if (cookie) headers.set('Cookie', cookie)
  }

  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers,
  })

  if (withCookies) {
    mergeCookiesFromHeaders(response.headers)
  }

  const data = (await response.json()) as T
  return {
    ok: response.ok,
    status: response.status,
    data,
    headers: response.headers,
  }
}

async function requestBinary(path: string, withCookies = false) {
  const baseUrl = await getServiceBaseUrl()
  const headers = new Headers()
  if (withCookies) {
    const cookie = getCookieHeader()
    if (cookie) headers.set('Cookie', cookie)
  }

  const response = await fetch(`${baseUrl}${path}`, { headers })
  if (withCookies) {
    mergeCookiesFromHeaders(response.headers)
  }

  return {
    ok: response.ok,
    status: response.status,
    contentType: response.headers.get('content-type') || 'application/octet-stream',
    bytes: Buffer.from(await response.arrayBuffer()),
    headers: response.headers,
  }
}

async function requestText(path: string) {
  const baseUrl = await getServiceBaseUrl()
  const response = await fetch(`${baseUrl}${path}`)
  return {
    ok: response.ok,
    status: response.status,
    text: await response.text(),
  }
}

async function getHealthStatus() {
  try {
    const baseUrl = await getServiceBaseUrl()
    const response = await fetch(`${baseUrl}/api/health`, {
      signal: AbortSignal.timeout(2000),
    })
    if (!response.ok) return { healthy: false, message: `HTTP ${response.status}` }
    return { healthy: true, message: '服务健康' }
  } catch (error) {
    return {
      healthy: false,
      message: error instanceof Error ? error.message : '服务未启动',
    }
  }
}

async function waitForHealth(timeoutMs = 20000) {
  const startedAt = Date.now()
  while (Date.now() - startedAt < timeoutMs) {
    const health = await getHealthStatus()
    if (health.healthy) return true
    await new Promise((resolve) => setTimeout(resolve, 800))
  }
  return false
}

async function ensureWatchPython() {
  const envStatus = await getEnvironmentStatus()
  if (!envStatus.python_found || !envStatus.python_ok || !envStatus.python_cmd) {
    throw new Error(envStatus.install_hint || '缺少可用 Python 环境')
  }

  const { watchRequirementsPath, watchServiceDir } = getSkillPaths()
  const requirements = await readFile(watchRequirementsPath, 'utf-8')
  const venvDir = join(getRuntimeRoot(), 'watch-service-venv')

  return ensureManagedVenv({
    venvDir,
    basePython: envStatus.python_cmd,
    cwd: watchServiceDir,
    installArgs: ['-r', watchRequirementsPath],
    fingerprintSource: requirements,
    label: 'watch',
  })
}

async function ensureServiceReady() {
  const health = await getHealthStatus()
  if (!health.healthy) {
    throw new Error('订阅服务未启动，请先启动服务。')
  }
}

async function runSummaryScript() {
  const envStatus = await getEnvironmentStatus()
  if (!envStatus.python_cmd) {
    return '暂无摘要，当前环境缺少 Python。'
  }

  const { watchSummaryScriptPath } = getSkillPaths()
  const result = await runCommand(envStatus.python_cmd, [watchSummaryScriptPath])
  return (result.stdout || result.stderr || '暂无摘要').trim()
}

export async function getServiceStatus(): Promise<WatchServiceStatus> {
  const baseUrl = await getServiceBaseUrl()
  const health = await getHealthStatus()

  return {
    success: true,
    running: health.healthy || managedProcess !== null,
    managedByApp: managedProcess !== null,
    healthy: health.healthy,
    baseUrl,
    message: health.healthy ? '订阅服务运行中。' : `订阅服务未启动：${health.message}`,
    logs: [...serviceLogs],
  }
}

export async function startService(): Promise<WatchServiceStatus> {
  const currentStatus = await getServiceStatus()
  if (currentStatus.healthy) {
    return currentStatus
  }

  if (managedProcess) {
    return currentStatus
  }

  const { watchAppPath, watchServiceDir } = getSkillPaths()
  const pythonPath = await ensureWatchPython()
  appendServiceLog(`启动订阅服务：${pythonPath}`)

  managedProcess = spawn(pythonPath, [watchAppPath], {
    cwd: watchServiceDir,
    windowsHide: true,
    env: {
      ...process.env,
      PYTHONIOENCODING: 'utf-8',
    },
  })

  managedProcess.stdout.on('data', (chunk) => {
    appendServiceLog(chunk.toString().trim())
  })

  managedProcess.stderr.on('data', (chunk) => {
    appendServiceLog(chunk.toString().trim())
  })

  managedProcess.on('close', (code) => {
    appendServiceLog(`订阅服务已退出，code=${code ?? 0}`)
    managedProcess = null
  })

  const ready = await waitForHealth()
  if (!ready) {
    appendServiceLog('订阅服务启动超时')
  } else {
    appendServiceLog('订阅服务启动成功')
  }

  return getServiceStatus()
}

export async function stopService(): Promise<WatchServiceStatus> {
  if (managedProcess) {
    appendServiceLog('停止订阅服务')
    managedProcess.kill()
    managedProcess = null
    await new Promise((resolve) => setTimeout(resolve, 800))
  }

  return getServiceStatus()
}

export async function shutdownServiceProcess() {
  if (!managedProcess) return
  managedProcess.kill()
  managedProcess = null
}

export async function getLoginStatus(): Promise<OperationResult<WatchLoginStatus>> {
  try {
    await ensureServiceReady()
    const response = await requestJson<WatchLoginStatus>('/api/admin/status')
    return {
      success: response.ok,
      message: response.ok ? '已获取登录状态。' : '获取登录状态失败。',
      data: response.data,
    }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : '获取登录状态失败',
    }
  }
}

export async function startLoginSession(): Promise<OperationResult<{ sessionId: string }>> {
  try {
    await ensureServiceReady()
    loginCookieJar = new Map()
    currentSessionId = randomUUID()
    const response = await requestJson(`/api/login/session/${currentSessionId}`, { method: 'POST' }, true)

    if (!response.ok) {
      return {
        success: false,
        message: '创建登录会话失败。',
      }
    }

    return {
      success: true,
      message: '登录会话已创建。',
      data: { sessionId: currentSessionId },
    }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : '创建登录会话失败',
    }
  }
}

export async function getLoginQrCode() {
  try {
    await ensureServiceReady()
    const response = await requestBinary('/api/login/getqrcode', true)
    if (!response.ok) {
      return {
        success: false,
        message: `获取二维码失败，HTTP ${response.status}`,
      }
    }

    return {
      success: true,
      message: '二维码已获取。',
      data: {
        dataUrl: `data:${response.contentType};base64,${response.bytes.toString('base64')}`,
      },
    }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : '获取二维码失败',
    }
  }
}

function normalizeScanMessage(raw: Record<string, unknown>) {
  const statusCode =
    typeof raw.status === 'number'
      ? raw.status
      : typeof raw.status === 'string'
        ? Number(raw.status)
        : undefined

  switch (statusCode) {
    case 0:
      return { statusCode, message: '等待扫码。' }
    case 4:
    case 6:
      return { statusCode, message: '已扫码，请在手机上确认登录。' }
    case 1:
      return { statusCode, message: '扫码确认成功，可以完成登录。' }
    case 2:
    case 3:
      return { statusCode, message: '二维码已过期，请重新获取。' }
    default:
      return { statusCode, message: '扫码状态已更新。' }
  }
}

export async function checkLoginScan(): Promise<WatchScanStatus> {
  try {
    await ensureServiceReady()
    const response = await requestJson<Record<string, unknown>>('/api/login/scan', {}, true)
    const normalized = normalizeScanMessage(response.data)

    return {
      success: response.ok,
      statusCode: normalized.statusCode,
      message: normalized.message,
      raw: response.data,
    }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : '检查扫码状态失败',
    }
  }
}

export async function completeLogin(): Promise<OperationResult<{ nickname?: string; fakeid?: string }>> {
  try {
    await ensureServiceReady()
    const response = await requestJson<{
      success?: boolean
      message?: string
      data?: { nickname?: string; fakeid?: string }
      error?: string
    }>('/api/login/bizlogin', { method: 'POST' }, true)

    if (!response.ok || !response.data.success) {
      return {
        success: false,
        message: response.data.error || response.data.message || '完成登录失败。',
      }
    }

    loginCookieJar = new Map()
    return {
      success: true,
      message: response.data.message || '登录成功。',
      data: {
        nickname: response.data.data?.nickname,
        fakeid: response.data.data?.fakeid,
      },
    }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : '完成登录失败',
    }
  }
}

export async function searchAccounts(query: string): Promise<OperationResult<WatchSearchAccount[]>> {
  try {
    await ensureServiceReady()
    const response = await requestJson<{
      success?: boolean
      data?: { list?: WatchSearchAccount[] }
      error?: string
    }>(`/api/public/searchbiz?query=${encodeURIComponent(query)}`)

    if (!response.ok || !response.data.success) {
      return {
        success: false,
        message: response.data.error || '搜索公众号失败。',
      }
    }

    return {
      success: true,
      message: '公众号搜索完成。',
      data: response.data.data?.list || [],
    }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : '搜索公众号失败',
    }
  }
}

export async function listSubscriptions(): Promise<OperationResult<WatchSubscription[]>> {
  try {
    await ensureServiceReady()
    const response = await requestJson<{
      success?: boolean
      data?: WatchSubscription[]
      error?: string
    }>('/api/rss/subscriptions')

    if (!response.ok || !response.data.success) {
      return {
        success: false,
        message: response.data.error || '获取订阅列表失败。',
      }
    }

    return {
      success: true,
      message: '已获取订阅列表。',
      data: response.data.data || [],
    }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : '获取订阅列表失败',
    }
  }
}

export async function addSubscription(account: WatchSearchAccount): Promise<OperationResult> {
  try {
    await ensureServiceReady()
    const response = await requestJson<{ success?: boolean; message?: string }>(
      '/api/rss/subscribe',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fakeid: account.fakeid,
          nickname: account.nickname,
          alias: account.alias,
          head_img: account.round_head_img,
        }),
      }
    )

    return {
      success: !!response.data.success,
      message: response.data.message || '订阅已更新。',
    }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : '添加订阅失败',
    }
  }
}

export async function removeSubscription(fakeid: string): Promise<OperationResult> {
  try {
    await ensureServiceReady()
    const response = await requestJson<{ success?: boolean; message?: string }>(
      `/api/rss/subscribe/${fakeid}`,
      { method: 'DELETE' }
    )

    return {
      success: !!response.data.success,
      message: response.data.message || '订阅已删除。',
    }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : '删除订阅失败',
    }
  }
}

export async function listArticles(payload: {
  fakeid: string
  keyword?: string
  begin?: number
  count?: number
}): Promise<OperationResult<{ items: WatchArticleListItem[]; total: number }>> {
  try {
    await ensureServiceReady()

    const params = new URLSearchParams({
      fakeid: payload.fakeid,
      begin: String(payload.begin ?? 0),
      count: String(payload.count ?? 10),
    })

    if (payload.keyword?.trim()) {
      params.set('keyword', payload.keyword.trim())
    }

    const response = await requestJson<{
      success?: boolean
      data?: { articles?: WatchArticleListItem[]; total?: number }
      error?: string
    }>(`/api/public/articles?${params.toString()}`)

    if (!response.ok || !response.data.success) {
      return {
        success: false,
        message: response.data.error || '获取文章列表失败。',
      }
    }

    return {
      success: true,
      message: '已获取文章列表。',
      data: {
        items: response.data.data?.articles || [],
        total: response.data.data?.total || 0,
      },
    }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : '获取文章列表失败',
    }
  }
}

export async function getArticleDetail(url: string): Promise<OperationResult<WatchArticleDetail>> {
  try {
    await ensureServiceReady()
    const response = await requestJson<{
      success?: boolean
      data?: WatchArticleDetail
      error?: string
    }>('/api/article', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    })

    if (!response.ok || !response.data.success || !response.data.data) {
      return {
        success: false,
        message: response.data.error || '获取文章详情失败。',
      }
    }

    return {
      success: true,
      message: '已获取文章详情。',
      data: response.data.data,
    }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : '获取文章详情失败',
    }
  }
}

export async function triggerPoll(): Promise<OperationResult<{ summary: string }>> {
  try {
    await ensureServiceReady()
    const response = await requestJson<{ success?: boolean; data?: { message?: string } }>(
      '/api/rss/poll',
      { method: 'POST' }
    )

    if (!response.ok || !response.data.success) {
      return {
        success: false,
        message: response.data.data?.message || '轮询失败。',
      }
    }

    const summary = await runSummaryScript()
    return {
      success: true,
      message: response.data.data?.message || '轮询完成。',
      data: { summary },
    }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : '轮询失败',
    }
  }
}

export async function getPollerStatus(): Promise<OperationResult<WatchPollStatus>> {
  try {
    await ensureServiceReady()
    const response = await requestJson<{
      success?: boolean
      data?: WatchPollStatus
      error?: string
    }>('/api/rss/status')

    if (!response.ok || !response.data.success || !response.data.data) {
      return {
        success: false,
        message: response.data.error || '获取轮询状态失败。',
      }
    }

    return {
      success: true,
      message: '已获取轮询状态。',
      data: response.data.data,
    }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : '获取轮询状态失败',
    }
  }
}

export async function downloadSubscriptionsExport(format: 'csv' | 'opml') {
  await ensureServiceReady()
  const response = await requestText(`/api/rss/export?format=${format}`)
  if (!response.ok) {
    throw new Error(`导出订阅失败，HTTP ${response.status}`)
  }

  return {
    filename: `wechat-subscriptions.${format}`,
    content: response.text,
  }
}

export async function getServiceLogLines() {
  return [...serviceLogs]
}

export async function getWatchServiceScriptPreview() {
  const { watchAppPath, watchRequirementsPath } = getSkillPaths()
  const [appSource, requirements] = await Promise.all([
    readFile(watchAppPath, 'utf-8'),
    existsSync(watchRequirementsPath) ? readFile(watchRequirementsPath, 'utf-8') : Promise.resolve(''),
  ])

  return {
    appSource,
    requirements,
  }
}
