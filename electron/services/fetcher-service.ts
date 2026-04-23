import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import type { OperationResult, FetchedArticle, PythonEnvStatus } from '../../src/types/contracts'
import { getRuntimeRoot, getSkillPaths } from '../utils/app-paths'
import { extractJsonObject, runCommand } from '../utils/command'
import { ensureManagedVenv } from '../utils/python-runtime'
import { pushLog } from '../utils/logger'

const EMPTY_STATUS: PythonEnvStatus = {
  python_found: false,
  python_cmd: null,
  python_version: null,
  python_ok: false,
  uv_found: false,
  venv_available: false,
  install_hint: '未检测到 Python 环境。',
}

async function getPythonLauncher() {
  const candidates = ['python', 'python3']
  for (const candidate of candidates) {
    try {
      const result = await runCommand(candidate, ['--version'])
      if (result.exitCode === 0) {
        return candidate
      }
    } catch {
      continue
    }
  }

  return null
}

export async function getEnvironmentStatus(): Promise<PythonEnvStatus> {
  const { fetcherEnvCheckPath } = getSkillPaths()
  const launcher = await getPythonLauncher()
  if (!launcher) return EMPTY_STATUS

  try {
    const result = await runCommand(launcher, [fetcherEnvCheckPath], {
      env: {
        PYTHONIOENCODING: 'utf-8',
        PYTHONUTF8: '1',
      },
    })
    const parsed = extractJsonObject(result.stdout) || extractJsonObject(result.stderr)
    if (!parsed) return EMPTY_STATUS
    return parsed as unknown as PythonEnvStatus
  } catch {
    return EMPTY_STATUS
  }
}

async function runFetcherWithUv(scriptPath: string, url: string, maxChars: number) {
  return runCommand('uv', [
    'run',
    '--with',
    'scrapling[fetchers]',
    '--with',
    'html2text',
    'python',
    scriptPath,
    url,
    String(maxChars),
    '--json',
  ], {
    env: {
      PYTHONIOENCODING: 'utf-8',
      PYTHONUTF8: '1',
    },
  })
}

async function runFetcherWithManagedVenv(
  basePython: string,
  scriptPath: string,
  url: string,
  maxChars: number
) {
  const venvDir = join(getRuntimeRoot(), 'fetcher-venv')
  const pythonPath = await ensureManagedVenv({
    venvDir,
    basePython,
    cwd: getSkillPaths().fetcherDir,
    installArgs: ['scrapling[fetchers]', 'html2text'],
    fingerprintSource: 'scrapling[fetchers]|html2text',
    label: 'fetcher',
  })

  return runCommand(pythonPath, [scriptPath, url, String(maxChars), '--json'], {
    env: {
      PYTHONIOENCODING: 'utf-8',
      PYTHONUTF8: '1',
    },
  })
}

export async function fetchArticle(payload: { url: string; maxChars: number }): Promise<OperationResult<FetchedArticle>> {
  const envStatus = await getEnvironmentStatus()
  if (!envStatus.python_found || !envStatus.python_ok || !envStatus.python_cmd) {
    return {
      success: false,
      message: envStatus.install_hint || '当前环境不满足抓取所需的 Python 版本。',
    }
  }

  const { fetcherScriptPath } = getSkillPaths()
  pushLog('fetcher', `开始抓取文章：${payload.url}`)

  try {
    const result = envStatus.uv_found
      ? await runFetcherWithUv(fetcherScriptPath, payload.url, payload.maxChars)
      : await runFetcherWithManagedVenv(
          envStatus.python_cmd,
          fetcherScriptPath,
          payload.url,
          payload.maxChars
        )

    if (result.exitCode !== 0) {
      return {
        success: false,
        message: result.stderr || result.stdout || '抓取失败',
      }
    }

    const parsed = extractJsonObject(result.stdout) || extractJsonObject(result.stderr)
    if (!parsed) {
      return {
        success: false,
        message: '抓取失败，未返回可解析结果。',
      }
    }

    const article: FetchedArticle = {
      title: String(parsed.title || ''),
      coverUrl: String(parsed.cover_url || ''),
      markdown: String(parsed.markdown || ''),
      sourceUrl: payload.url,
    }

    pushLog('fetcher', `抓取完成：${article.title || '未命名文章'}`)
    return {
      success: true,
      message: '文章抓取完成。',
      data: article,
    }
  } catch (error) {
    pushLog('fetcher', `抓取异常：${error instanceof Error ? error.message : '未知错误'}`)
    return {
      success: false,
      message: error instanceof Error ? error.message : '抓取失败',
    }
  }
}

export async function loadFetcherScriptPreview() {
  const { fetcherScriptPath } = getSkillPaths()
  return readFile(fetcherScriptPath, 'utf-8')
}
