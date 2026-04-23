import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

import { runCommand } from './command'
import { pushLog } from './logger'

export function getVenvPythonPath(venvDir: string) {
  return process.platform === 'win32'
    ? join(venvDir, 'Scripts', 'python.exe')
    : join(venvDir, 'bin', 'python')
}

export async function ensureManagedVenv(payload: {
  venvDir: string
  basePython: string
  fingerprintSource: string
  installArgs: string[]
  cwd: string
  label: string
}) {
  const markerPath = join(payload.venvDir, '.install-hash')
  const pythonPath = getVenvPythonPath(payload.venvDir)
  const fingerprint = createHash('sha1').update(payload.fingerprintSource).digest('hex')

  await mkdir(payload.venvDir, { recursive: true })

  if (!existsSync(pythonPath)) {
    pushLog(payload.label, '创建受管 Python 虚拟环境')
    const created = await runCommand(payload.basePython, ['-m', 'venv', payload.venvDir], {
      cwd: payload.cwd,
    })
    if (created.exitCode !== 0) {
      throw new Error(created.stderr || created.stdout || '创建虚拟环境失败')
    }
  }

  let installedFingerprint = ''
  if (existsSync(markerPath)) {
    installedFingerprint = await readFile(markerPath, 'utf-8')
  }

  if (installedFingerprint.trim() !== fingerprint) {
    pushLog(payload.label, '安装/更新虚拟环境依赖')
    const pipUpgrade = await runCommand(pythonPath, ['-m', 'pip', 'install', '--upgrade', 'pip'], {
      cwd: payload.cwd,
    })
    if (pipUpgrade.exitCode !== 0) {
      throw new Error(pipUpgrade.stderr || pipUpgrade.stdout || '升级 pip 失败')
    }

    const installed = await runCommand(
      pythonPath,
      ['-m', 'pip', 'install', ...payload.installArgs],
      {
        cwd: payload.cwd,
      }
    )
    if (installed.exitCode !== 0) {
      throw new Error(installed.stderr || installed.stdout || '安装 Python 依赖失败')
    }

    await writeFile(markerPath, fingerprint, 'utf-8')
  }

  return pythonPath
}
