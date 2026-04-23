import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname } from 'node:path'

import type { WorkspaceState } from '../../src/types/contracts'
import { getWorkspaceStatePath } from '../utils/app-paths'

const DEFAULT_WORKSPACE_STATE: WorkspaceState = {
  markdown: '# 公众号排版助手\n\n在这里输入 Markdown 内容...',
  title: '',
  author: '',
  cover: '',
  sourceUrl: '',
  themeId: '',
  previewThemeTab: 'system',
  previewThemeKey: 'tech-blue',
  previewCustomization: {
    headingFontSize: 32,
    headingColor: '',
    subheadingFontSize: 22,
    subheadingRadius: 14,
    subheadingBackground: '',
    subheadingTextColor: '',
    textColor: '',
    fontSize: 16,
    paragraphSpacing: 1,
    contentBackground: '#ffffff',
    contentRadius: 0,
    outerBackground: '#ffffff',
    outerPadding: 0,
    outerRadius: 0,
  },
  lastPreviewHtml: '',
  activeTab: 'publisher',
}

export async function getWorkspaceState() {
  const filePath = getWorkspaceStatePath()
  if (!existsSync(filePath)) return DEFAULT_WORKSPACE_STATE

  try {
    const raw = await readFile(filePath, 'utf-8')
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>
    return {
      ...DEFAULT_WORKSPACE_STATE,
      ...parsed,
      previewCustomization: {
        ...DEFAULT_WORKSPACE_STATE.previewCustomization,
        ...(parsed.previewCustomization || {}),
      },
    }
  } catch {
    return DEFAULT_WORKSPACE_STATE
  }
}

export async function saveWorkspaceState(state: WorkspaceState) {
  const filePath = getWorkspaceStatePath()
  await mkdir(dirname(filePath), { recursive: true })
  await writeFile(filePath, JSON.stringify(state, null, 2), 'utf-8')
}
