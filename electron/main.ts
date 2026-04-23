import { app, BrowserWindow, clipboard, dialog, ipcMain, net, protocol, shell } from 'electron'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import type { AppConfigSection, ConfigSnapshot } from '../src/types/contracts'
import { fetchArticle, getEnvironmentStatus } from './services/fetcher-service'
import {
  getIllustrationTaskStatus,
  listIllustrationGallery,
  retryFailedIllustrations,
  startIllustrationTask,
  syncGalleryToMarkdown,
} from './services/illustration-service'
import {
  createComicProject,
  getComicEnvironmentStatus,
  getComicPreferences,
  getComicProjectDetail,
  getComicTaskStatus,
  importCharacterReference,
  listComicProjects,
  mergeComicProjectPdf,
  regenerateComicPages,
  runComicStage,
  saveComicPreferences,
} from './services/comic-service'
import { getWorkspaceState, saveWorkspaceState } from './services/workspace-store'
import {
  checkIpAndMeta,
  inferSuggestedMarkdownName,
  publishDraft,
  renderPreview,
  syncThemes,
} from './services/publisher-service'
import {
  addSubscription,
  checkLoginScan,
  completeLogin,
  downloadSubscriptionsExport,
  getLoginQrCode,
  getLoginStatus,
  getPollerStatus,
  getServiceStatus,
  getArticleDetail,
  listArticles,
  listSubscriptions,
  removeSubscription,
  searchAccounts,
  shutdownServiceProcess,
  startLoginSession,
  startService,
  stopService,
  triggerPoll,
} from './services/watch-service'
import { getRootDir, getSkillPaths } from './utils/app-paths'
import {
  IMAGE_ENV_KEYS,
  isConfigured,
  PUBLISHER_ENV_KEYS,
  readEnvFile,
  updateEnvFile,
  WATCH_ENV_KEYS,
} from './utils/env-files'
import { getRecentLogs, pushLog } from './utils/logger'

const currentDir = dirname(fileURLToPath(import.meta.url))

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'local-image',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
])

let mainWindow: BrowserWindow | null = null

async function buildConfigSnapshot(): Promise<ConfigSnapshot> {
  const paths = getSkillPaths()
  const [publisherEnv, watchEnv, imageEnv, runtimeStatus] = await Promise.all([
    readEnvFile(paths.publisherEnvPath),
    readEnvFile(paths.watchEnvPath),
    readEnvFile(paths.imageEnvPath),
    getEnvironmentStatus(),
  ])

  const publisher = Object.fromEntries(
    PUBLISHER_ENV_KEYS.map((key) => [
      key,
      {
        key,
        value: publisherEnv.values[key] || '',
        configured: isConfigured(publisherEnv.values[key]),
      },
    ])
  )

  const watch = Object.fromEntries(
    WATCH_ENV_KEYS.map((key) => [
      key,
      {
        key,
        value: watchEnv.values[key] || '',
        configured: isConfigured(watchEnv.values[key]),
      },
    ])
  )

  const image = Object.fromEntries(
    IMAGE_ENV_KEYS.map((key) => [
      key,
      {
        key,
        value: imageEnv.values[key] || '',
        configured: isConfigured(imageEnv.values[key]),
      },
    ])
  )

  return {
    publisher,
    watch,
    image,
    runtime: {
      publisherEnvPath: paths.publisherEnvPath,
      watchEnvPath: paths.watchEnvPath,
      imageEnvPath: paths.imageEnvPath,
      comicPreferencesPath: paths.comicPreferencesPath,
      comicOutputRoot: paths.comicOutputRoot,
      pythonFound: runtimeStatus.python_found,
      pythonCommand: runtimeStatus.python_cmd ?? undefined,
      pythonVersion: runtimeStatus.python_version ?? undefined,
      pythonOk: runtimeStatus.python_ok,
      uvFound: runtimeStatus.uv_found,
      venvAvailable: runtimeStatus.venv_available,
      installHint: runtimeStatus.install_hint,
      rootDir: getRootDir(),
    },
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1560,
    height: 960,
    minWidth: 1280,
    minHeight: 760,
    backgroundColor: '#f3f4f6',
    title: '公众号排版助手',
    webPreferences: {
      preload: join(currentDir, 'preload.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  const devServerUrl = process.env.VITE_DEV_SERVER_URL
  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl)
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  } else {
    mainWindow.loadFile(join(currentDir, '../dist/index.html'))
  }
}

function registerIpcHandlers() {
  ipcMain.handle('system:getWorkspaceState', async () => getWorkspaceState())
  ipcMain.handle('system:saveWorkspaceState', async (_event, state) => saveWorkspaceState(state))
  ipcMain.handle('system:chooseMarkdownFile', async () => {
    const result = await dialog.showOpenDialog({
      title: '选择 Markdown 文件',
      properties: ['openFile'],
      filters: [{ name: 'Markdown', extensions: ['md', 'markdown'] }],
    })

    if (result.canceled || !result.filePaths[0]) {
      return {
        success: false,
        message: '已取消选择文件。',
      }
    }

    const filePath = result.filePaths[0]
    const content = await readFile(filePath, 'utf-8')
    pushLog('system', `已打开 Markdown 文件：${basename(filePath)}`)

    return {
      success: true,
      message: '文件已读取。',
      data: {
        path: filePath,
        content,
      },
    }
  })

  ipcMain.handle('system:chooseImageFile', async () => {
    const result = await dialog.showOpenDialog({
      title: '选择角色参考图',
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
    })

    if (result.canceled || !result.filePaths[0]) {
      return {
        success: false,
        message: '已取消选择图片。',
      }
    }

    const filePath = result.filePaths[0]
    pushLog('system', `已选择角色参考图：${basename(filePath)}`)

    return {
      success: true,
      message: '图片已选择。',
      data: {
        path: filePath,
      },
    }
  })

  ipcMain.handle('system:saveMarkdownFile', async (_event, payload) => {
    const result = await dialog.showSaveDialog({
      title: '导出 Markdown',
      defaultPath: payload.suggestedName || inferSuggestedMarkdownName('article'),
      filters: [{ name: 'Markdown', extensions: ['md'] }],
    })

    if (result.canceled || !result.filePath) {
      return {
        success: false,
        message: '已取消导出。',
      }
    }

    await mkdir(dirname(result.filePath), { recursive: true })
    await writeFile(result.filePath, payload.content, 'utf-8')
    pushLog('system', `已导出 Markdown：${result.filePath}`)

    return {
      success: true,
      message: 'Markdown 已导出。',
      data: {
        path: result.filePath,
      },
    }
  })

  ipcMain.handle('system:copyRichContent', async (_event, payload: { html: string; text: string }) => {
    clipboard.write({
      html: payload.html,
      text: payload.text,
    })

    return {
      success: true,
      message: '已复制到剪贴板。',
    }
  })

  ipcMain.handle('system:openExternal', async (_event, url: string) => {
    await shell.openExternal(url)
  })

  ipcMain.handle('system:getRecentLogs', async () => getRecentLogs())

  ipcMain.handle('config:getSnapshot', async () => buildConfigSnapshot())
  ipcMain.handle(
    'config:saveSection',
    async (_event, section: AppConfigSection, values: Record<string, string>) => {
      const paths = getSkillPaths()

      if (section === 'publisher') {
        await updateEnvFile(paths.publisherEnvPath, values, PUBLISHER_ENV_KEYS)
      } else if (section === 'watch') {
        await updateEnvFile(paths.watchEnvPath, values, WATCH_ENV_KEYS)
      } else if (section === 'image') {
        await updateEnvFile(paths.imageEnvPath, values, IMAGE_ENV_KEYS)
      } else {
        return {
          success: false,
          message: '运行环境为只读信息，不支持保存。',
        }
      }

      pushLog('config', `已保存 ${section} 配置`)
      return {
        success: true,
        message: '配置已保存。',
        data: await buildConfigSnapshot(),
      }
    }
  )

  ipcMain.handle('fetcher:getEnvironmentStatus', async () => getEnvironmentStatus())
  ipcMain.handle('fetcher:fetchArticle', async (_event, payload) => fetchArticle(payload))
  ipcMain.handle('illustration:startTask', async (_event, payload) => startIllustrationTask(payload))
  ipcMain.handle('illustration:getStatus', async () => getIllustrationTaskStatus())
  ipcMain.handle('illustration:retryFailed', async () => retryFailedIllustrations())
  ipcMain.handle('illustration:listGallery', async (_event, payload) => listIllustrationGallery(payload))
  ipcMain.handle('illustration:syncGalleryToMarkdown', async (_event, payload) => syncGalleryToMarkdown(payload))
  ipcMain.handle('comic:getEnvironmentStatus', async () => getComicEnvironmentStatus())
  ipcMain.handle('comic:getPreferences', async () => getComicPreferences())
  ipcMain.handle('comic:savePreferences', async (_event, payload) => saveComicPreferences(payload))
  ipcMain.handle('comic:createProject', async (_event, payload) => createComicProject(payload))
  ipcMain.handle('comic:runStage', async (_event, payload) => runComicStage(payload))
  ipcMain.handle('comic:getStatus', async () => getComicTaskStatus())
  ipcMain.handle('comic:listProjects', async () => listComicProjects())
  ipcMain.handle('comic:getProjectDetail', async (_event, projectPath: string) => getComicProjectDetail(projectPath))
  ipcMain.handle('comic:importCharacterReference', async (_event, payload) => importCharacterReference(payload))
  ipcMain.handle('comic:regeneratePages', async (_event, payload) => regenerateComicPages(payload))
  ipcMain.handle('comic:mergePdf', async (_event, payload) => mergeComicProjectPdf(payload))

  ipcMain.handle('publisher:renderPreview', async (_event, payload) =>
    renderPreview(payload.markdown, payload.themeId)
  )
  ipcMain.handle('publisher:syncThemes', async () => syncThemes())
  ipcMain.handle('publisher:checkIpAndMeta', async (_event, payload) => checkIpAndMeta(payload))
  ipcMain.handle('publisher:publishDraft', async (_event, payload) => publishDraft(payload))

  ipcMain.handle('watch:startService', async () => startService())
  ipcMain.handle('watch:stopService', async () => stopService())
  ipcMain.handle('watch:getServiceStatus', async () => getServiceStatus())
  ipcMain.handle('watch:getLoginStatus', async () => getLoginStatus())
  ipcMain.handle('watch:startLoginSession', async () => startLoginSession())
  ipcMain.handle('watch:getLoginQrCode', async () => getLoginQrCode())
  ipcMain.handle('watch:checkLoginScan', async () => checkLoginScan())
  ipcMain.handle('watch:completeLogin', async () => completeLogin())
  ipcMain.handle('watch:searchAccounts', async (_event, query: string) => searchAccounts(query))
  ipcMain.handle('watch:listSubscriptions', async () => listSubscriptions())
  ipcMain.handle('watch:addSubscription', async (_event, payload) => addSubscription(payload))
  ipcMain.handle('watch:removeSubscription', async (_event, fakeid: string) => removeSubscription(fakeid))
  ipcMain.handle('watch:listArticles', async (_event, payload) => listArticles(payload))
  ipcMain.handle('watch:getArticleDetail', async (_event, url: string) => getArticleDetail(url))
  ipcMain.handle('watch:triggerPoll', async () => triggerPoll())
  ipcMain.handle('watch:getPollerStatus', async () => getPollerStatus())
  ipcMain.handle('watch:exportSubscriptions', async (_event, format: 'csv' | 'opml') => {
    try {
      const { filename, content } = await downloadSubscriptionsExport(format)
      const result = await dialog.showSaveDialog({
        title: '导出订阅列表',
        defaultPath: filename,
      })

      if (result.canceled || !result.filePath) {
        return {
          success: false,
          message: '已取消导出。',
        }
      }

      await mkdir(dirname(result.filePath), { recursive: true })
      await writeFile(result.filePath, content, 'utf-8')

      return {
        success: true,
        message: '订阅列表已导出。',
        data: {
          path: result.filePath,
        },
      }
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : '导出订阅失败',
      }
    }
  })
}

app.whenReady().then(() => {
  protocol.handle('local-image', async (request) => {
    const source = new URL(request.url).searchParams.get('source')
    if (!source) {
      return new Response('Missing source', { status: 400 })
    }

    try {
      const url = new URL(source)
      if (['mmbiz.qpic.cn', 'mmbiz.qlogo.cn', 'res.wx.qq.com'].includes(url.hostname)) {
        return net.fetch(source, {
          headers: {
            Referer: 'https://mp.weixin.qq.com/',
            Origin: 'https://mp.weixin.qq.com',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          } as Record<string, string>,
        })
      }
    } catch {
      return net.fetch(source)
    }

    return net.fetch(source)
  })

  if (!existsSync(join(getRootDir(), 'skills'))) {
    pushLog('system', '当前工作区未找到 skills 目录。')
  }

  registerIpcHandlers()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('before-quit', async () => {
  await shutdownServiceProcess()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
