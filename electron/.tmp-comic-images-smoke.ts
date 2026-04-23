import { existsSync } from 'node:fs'
import { readdir, rm } from 'node:fs/promises'

import { app } from 'electron'

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function main() {
  await app.whenReady()

  const {
    createComicProject,
    runComicStage,
    getComicProjectDetail,
    getComicTaskStatus,
  } = await import('./services/comic-service.ts')

  const title = 'codex-comic-images-smoke-test'
  const markdown = `# 漫画图片测试文章

## 第一章
这是一段非常短的内容，只用来验证充值后图片生成是否已经恢复正常。`

  let projectPath = ''

  try {
    const created = await createComicProject({
      markdown,
      title,
      provider: 'grsai',
      art: 'ligne-claire',
      tone: 'neutral',
      layout: 'standard',
      aspect: '3:4',
      language: 'zh',
    })
    console.log('CREATE:', created.success, created.message)
    if (!created.success || !created.data) {
      process.exitCode = 1
      return
    }
    projectPath = created.data.projectPath

    for (const stage of ['analysis', 'storyboard', 'prompts'] as const) {
      const result = await runComicStage({ projectPath, stage, provider: 'grsai' })
      console.log(stage.toUpperCase(), result.success, result.message)
      if (!result.success) {
        process.exitCode = 1
        return
      }
    }

    const start = await runComicStage({ projectPath, stage: 'images', provider: 'grsai' })
    console.log('IMAGES_START:', start.success, start.message)
    if (!start.success) {
      process.exitCode = 1
      return
    }

    const deadline = Date.now() + 6 * 60 * 1000
    while (Date.now() < deadline) {
      const status = getComicTaskStatus()
      console.log(
        'STATUS:',
        JSON.stringify({
          running: status.running,
          completed: status.completedPages,
          total: status.totalPages,
          success: status.successCount,
          failed: status.failureCount,
          current: status.currentTitle,
          concurrency: status.concurrency,
          message: status.message,
        })
      )

      if (!status.running) break
      await sleep(2000)
    }

    const detail = await getComicProjectDetail(projectPath)
    const imageFiles = existsSync(projectPath)
      ? (await readdir(projectPath)).filter((file) => file.endsWith('.png'))
      : []
    console.log('DETAIL_OK:', detail.success)
    console.log('READY_PAGES:', detail.data?.pages.filter((page) => page.ready).length ?? 0)
    console.log('IMAGE_FILES:', imageFiles.join(', '))
  } finally {
    if (projectPath && existsSync(projectPath)) {
      await rm(projectPath, { recursive: true, force: true })
      console.log('CLEANUP:', projectPath)
    }
    app.exit(process.exitCode ?? 0)
  }
}

void main().catch((error) => {
  console.error('SMOKE_ERROR:', error)
  process.exitCode = 1
  app.exit(1)
})
