import { app } from 'electron'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const currentDir = dirname(fileURLToPath(import.meta.url))
const rootDir = resolve(currentDir, '..')

export function getRootDir() {
  return rootDir
}

export function getSkillPaths() {
  const workspaceSkillsRoot = join(rootDir, 'skills')
  const skillsRoot = join(workspaceSkillsRoot, 'agent-skills')
  const localSkillConfigRoot = join(rootDir, '.baoyu-skills')
  const publisherDir = join(skillsRoot, 'md-to-wechat')
  const watchServiceDir = join(skillsRoot, 'wechat-watch', 'services', 'wechat-download-api')
  const fetcherDir = join(skillsRoot, 'scrapling-article-fetch')
  const illustrationDir = join(workspaceSkillsRoot, 'article-batch-illustration')
  const coverSkillDir = join(workspaceSkillsRoot, 'baoyu-cover-image')
  const imageGenDir = join(workspaceSkillsRoot, 'baoyu-image-gen')
  const comicSkillDir = join(workspaceSkillsRoot, 'baoyu-comic')
  const comicOutputRoot = join(rootDir, 'comic')

  return {
    workspaceSkillsRoot,
    skillsRoot,
    localSkillConfigRoot,
    publisherDir,
    publisherEnvPath: join(publisherDir, '.env'),
    publisherScriptPath: join(publisherDir, 'scripts', 'publish.cjs'),
    publisherThemesScriptPath: join(publisherDir, 'scripts', 'list_themes.cjs'),
    fetcherDir,
    fetcherEnvCheckPath: join(fetcherDir, 'scripts', 'check_python_env.py'),
    fetcherScriptPath: join(fetcherDir, 'scripts', 'scrapling_fetch.py'),
    watchServiceDir,
    watchEnvPath: join(watchServiceDir, '.env'),
    watchRequirementsPath: join(watchServiceDir, 'requirements.txt'),
    watchAppPath: join(watchServiceDir, 'app.py'),
    watchSummaryScriptPath: join(skillsRoot, 'wechat-watch', 'scripts', 'check_articles.py'),
    illustrationDir,
    illustrationScriptPath: join(illustrationDir, 'scripts', 'generate_image.py'),
    illustrationStyleGuidePath: join(illustrationDir, 'references', 'style-guide.md'),
    illustrationOutputRoot: join(illustrationDir, 'output'),
    coverSkillDir,
    coverOutputRoot: join(coverSkillDir, 'output'),
    coverBasePromptPath: join(coverSkillDir, 'references', 'base-prompt.md'),
    imageEnvPath: join(localSkillConfigRoot, '.env'),
    imageGenDir,
    imageGenScriptPath: join(imageGenDir, 'scripts', 'main.ts'),
    comicSkillDir,
    comicMergePdfScriptPath: join(comicSkillDir, 'scripts', 'merge-to-pdf.ts'),
    comicPreferencesPath: join(localSkillConfigRoot, 'baoyu-comic', 'EXTEND.md'),
    comicOutputRoot,
  }
}

export function getRuntimeRoot() {
  return join(app.getPath('userData'), 'runtime')
}

export function getTempRoot() {
  return join(app.getPath('userData'), 'temp')
}

export function getWorkspaceStatePath() {
  return join(app.getPath('userData'), 'workspace-state.json')
}
