import { existsSync } from 'node:fs'
import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'
import { homedir } from 'node:os'

import type {
  ComicArtStyle,
  ComicAspectRatio,
  ComicEnvironmentStatus,
  ComicLanguage,
  ComicLayout,
  ComicPageItem,
  ComicPreferences,
  ComicProjectDetail,
  ComicProjectSummary,
  ComicPromptFile,
  ComicStage,
  ComicTaskStatus,
  ComicTone,
  ImageProvider,
  OperationResult,
} from '../../src/types/contracts'
import { getSkillPaths } from '../utils/app-paths'
import { runCommand } from '../utils/command'
import { readMergedEnvFiles } from '../utils/env-files'
import { pushLog } from '../utils/logger'

type ProjectManifest = {
  version: 1
  slug: string
  title: string
  provider: ImageProvider
  art: ComicArtStyle
  tone: ComicTone
  layout: ComicLayout
  aspect: ComicAspectRatio
  language: ComicLanguage
  stage: ComicStage | 'idle'
  pageCount: number
  imageCount: number
  sourcePath: string
  characterReferencePath: string
  characterReferenceUrl?: string
  pdfPath?: string
  createdAt: string
  updatedAt: string
}

type DerivedPagePlan = {
  pageNumber: number
  filename: string
  imageFilename: string
  title: string
  summary: string
  panelCount: number
  panels: Array<{
    title: string
    description: string
  }>
}

type ComicProjectContext = {
  manifest: ProjectManifest
  projectPath: string
  sourceMarkdown: string
  pagePlans: DerivedPagePlan[]
}

type ImageEnvConfig = {
  GRSAI_API_KEY: string
  GRSAI_BASE_URL: string
  GRSAI_IMAGE_MODEL: string
  GOOGLE_API_KEY: string
  GEMINI_API_KEY: string
  GOOGLE_IMAGE_MODEL: string
  OPENAI_API_KEY: string
  OPENAI_IMAGE_MODEL: string
  DASHSCOPE_API_KEY: string
  DASHSCOPE_IMAGE_MODEL: string
  COMIC_UPLOAD_ENDPOINT: string
  COMIC_UPLOAD_BEARER_TOKEN: string
}

type CharacterDefinition = {
  name: string
  role: string
  age: string
  appearance: string[]
  costume: string[]
  expressions: string[]
  notes: string[]
}

const DEFAULT_COMIC_PREFERENCES: ComicPreferences = {
  watermarkEnabled: false,
  watermarkContent: '',
  watermarkPosition: 'bottom-right',
  preferredArt: 'auto',
  preferredTone: 'auto',
  preferredLayout: 'auto',
  preferredAspect: 'auto',
  language: 'auto',
}

const COMIC_STYLE_DESCRIPTIONS: Record<ComicArtStyle, string> = {
  'ligne-claire': 'Clean clear lines, flat colors, European educational comic feel.',
  manga: 'Expressive manga style with crisp panels, strong emotion, and readable action.',
  realistic: 'Realistic digital painting with period detail and cinematic lighting.',
  'ink-brush': 'Chinese ink brush comic style with expressive strokes and ink wash atmosphere.',
  chalk: 'Hand-drawn chalkboard illustration style with educational warmth.',
}

const COMIC_TONE_DESCRIPTIONS: Record<ComicTone, string> = {
  neutral: 'Balanced, rational, educational.',
  warm: 'Friendly, nostalgic, approachable.',
  dramatic: 'High contrast, intense, and powerful.',
  romantic: 'Soft, decorative, and emotionally tender.',
  energetic: 'Dynamic, bright, and exciting.',
  vintage: 'Historical, aged, and period-authentic.',
  action: 'Fast-paced with motion and impact.',
}

const COMIC_LAYOUT_PANEL_COUNT: Record<ComicLayout, number> = {
  standard: 4,
  cinematic: 3,
  dense: 6,
  splash: 1,
  mixed: 4,
  webtoon: 5,
}

const NPX_COMMAND = process.platform === 'win32' ? 'npx.cmd' : 'npx'
const COMIC_IMAGE_CONCURRENCY = 10

function createInitialComicStatus(): ComicTaskStatus {
  return {
    running: false,
    stage: null,
    provider: 'auto',
    concurrency: 0,
    totalPages: 0,
    completedPages: 0,
    successCount: 0,
    failureCount: 0,
    currentPage: null,
    currentTitle: '',
    failedPages: [],
    message: '暂无漫画任务。',
  }
}

let currentComicStatus: ComicTaskStatus = createInitialComicStatus()

function updateComicStatus(patch: Partial<ComicTaskStatus>) {
  currentComicStatus = {
    ...currentComicStatus,
    ...patch,
  }
}

function nowIso() {
  return new Date().toISOString()
}

function sanitizeName(input: string) {
  return input
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
}

function createSlug(input: string) {
  const cleaned = sanitizeName(input).replace(/[^\u4e00-\u9fffA-Za-z0-9 -]/g, '')
  const slug = cleaned.replace(/\s+/g, '-').slice(0, 48).toLowerCase()
  return slug || 'comic-project'
}

function stripFrontmatter(markdown: string) {
  return markdown.replace(/^---[\s\S]*?---\s*/m, '')
}

function extractTitle(markdown: string, fallback = '未命名知识漫画') {
  const match = stripFrontmatter(markdown).match(/^#\s+(.+)$/m)
  return sanitizeName(match?.[1] || fallback)
}

function detectLanguage(text: string): ComicLanguage {
  return /[\u4e00-\u9fff]/.test(text) ? 'zh' : 'en'
}

function inferAudience(markdown: string) {
  const source = markdown.toLowerCase()
  if (/(教程|how to|guide|步骤|实操|workflow|prompt|代码|编程)/i.test(source)) return 'Students / learners'
  if (/(strategy|商业|产品|增长|行业|分析)/i.test(source)) return 'Industry professionals'
  return 'General readers'
}

function inferNarrativeApproach(markdown: string) {
  const text = markdown.toLowerCase()
  if (/(历史|timeline|演化|里程碑|chronological|history)/i.test(text)) return 'chronological'
  if (/(framework|模型|原则|架构|method|system)/i.test(text)) return 'thematic'
  return 'section-driven'
}

function readFirstParagraphs(markdown: string, count = 3) {
  const text = stripFrontmatter(markdown)
  const beforeFirstH2 = text.split(/\n##\s+/)[0] || text
  return beforeFirstH2
    .split(/\n{2,}/)
    .map((item) => item.replace(/^#.+$/gm, '').trim())
    .filter(Boolean)
    .slice(0, count)
}

function splitSections(markdown: string) {
  const text = stripFrontmatter(markdown)
  const lines = text.split(/\r?\n/)
  const sections: Array<{ title: string; body: string }> = []
  let current: { title: string; lines: string[] } | null = null

  for (const line of lines) {
    const heading = line.match(/^##\s+(.+)$/)
    if (heading) {
      if (current) {
        const body = current.lines.join('\n').trim()
        if (body) sections.push({ title: sanitizeName(current.title), body })
      }

      current = {
        title: heading[1].trim(),
        lines: [],
      }
      continue
    }

    if (current) {
      current.lines.push(line)
    }
  }

  if (current) {
    const body = current.lines.join('\n').trim()
    if (body) sections.push({ title: sanitizeName(current.title), body })
  }

  if (!sections.length) {
    const paragraphs = stripFrontmatter(markdown)
      .split(/\n{2,}/)
      .map((item) => item.replace(/^#.+$/gm, '').trim())
      .filter(Boolean)
      .slice(0, 6)
    return paragraphs.map((paragraph, index) => ({
      title: `核心内容 ${index + 1}`,
      body: paragraph,
    }))
  }

  return sections
}

function splitIntoSentences(text: string) {
  return text
    .replace(/\n+/g, ' ')
    .split(/(?<=[。！？.!?])\s+/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function truncateText(input: string, length: number) {
  const normalized = input.replace(/\s+/g, ' ').trim()
  if (normalized.length <= length) return normalized
  return `${normalized.slice(0, length).trim()}...`
}

function deriveContentPages(markdown: string, layout: ComicLayout) {
  const sections = splitSections(markdown)
  const panelCount = COMIC_LAYOUT_PANEL_COUNT[layout]

  return sections.slice(0, 8).map((section, index) => {
    const sentences = splitIntoSentences(section.body)
    const panels = (sentences.length ? sentences : [section.body]).slice(0, Math.max(1, panelCount)).map((sentence, panelIndex) => ({
      title: `Panel ${panelIndex + 1}`,
      description: truncateText(sentence, 150),
    }))

    return {
      pageNumber: index + 1,
      title: section.title,
      summary: truncateText(section.body, 240),
      panelCount: Math.max(1, panels.length),
      panels,
      filename: `${String(index + 1).padStart(2, '0')}-page-${createSlug(section.title)}.md`,
      imageFilename: `${String(index + 1).padStart(2, '0')}-page-${createSlug(section.title)}.png`,
    } satisfies DerivedPagePlan
  })
}

function buildCoverPage(markdown: string, title: string): DerivedPagePlan {
  const intro = readFirstParagraphs(markdown, 2).join(' ')
  return {
    pageNumber: 0,
    title: '封面',
    summary: truncateText(intro || title, 220),
    panelCount: 1,
    panels: [
      {
        title: 'Cover',
        description: truncateText(intro || `A cover for ${title}`, 160),
      },
    ],
    filename: `00-cover-${createSlug(title)}.md`,
    imageFilename: `00-cover-${createSlug(title)}.png`,
  }
}

function derivePagePlans(markdown: string, title: string, layout: ComicLayout) {
  return [buildCoverPage(markdown, title), ...deriveContentPages(markdown, layout)]
}

function createCharacterDefinitions(title: string, art: ComicArtStyle): CharacterDefinition[] {
  const themeName = title.replace(/[《》]/g, '')

  return [
    {
      name: '小导',
      role: 'Learner / reader proxy',
      age: '18-28',
      appearance: ['圆脸或椭圆脸', '清爽短发', '好奇和专注的眼神', '轻便现代穿着'],
      costume: ['简洁上衣', '中性色裤装', '手持笔记本或平板'],
      expressions: ['Neutral: curious and calm', 'Happy: bright eyes and small smile', 'Thinking:眉头轻皱，手托下巴'],
      notes: [`Use ${art} style and keep the silhouette recognizable.`],
    },
    {
      name: '阿博',
      role: 'Mentor / explainer',
      age: '30-45',
      appearance: ['脸型偏长', '稳重气质', '带眼镜或识别性配饰', '姿态沉稳'],
      costume: ['轻商务外套或简洁衬衫', '配色偏深蓝、灰、棕'],
      expressions: ['Neutral: calm and authoritative', 'Explaining: open hand gesture', 'Determined: focused eyes'],
      notes: ['Used to explain concepts and connect sections.'],
    },
    {
      name: themeName.length > 12 ? '主题精灵' : themeName,
      role: 'Topic embodiment / visual metaphor',
      age: 'ageless symbolic role',
      appearance: ['可拟人化的主题化身', '与文章核心概念相关的视觉元素', '轮廓鲜明'],
      costume: ['主题相关图形元素融入外观', '配色与文章关键词保持一致'],
      expressions: ['Neutral: iconic pose', 'Active: demonstrates concept visually', 'Highlight: serves as page focal element'],
      notes: ['Represents the article’s core concept without becoming too abstract.'],
    },
  ]
}

function formatCharacterMarkdown(title: string, art: ComicArtStyle, tone: ComicTone, characters: CharacterDefinition[]) {
  const lines = [`# Character Definitions - ${title}`, '', `**Style**: ${art}`, `**Art Direction**: ${COMIC_STYLE_DESCRIPTIONS[art]}`, `**Tone**: ${COMIC_TONE_DESCRIPTIONS[tone]}`, '', '---', '']

  for (const [index, character] of characters.entries()) {
    lines.push(
      `## Character ${index + 1}: ${character.name}`,
      '',
      `**Role**: ${character.role}`,
      `**Age**: ${character.age}`,
      '',
      '**Appearance**:',
      ...character.appearance.map((item) => `- ${item}`),
      '',
      '**Costume**:',
      ...character.costume.map((item) => `- ${item}`),
      '',
      '**Expression Range**:',
      ...character.expressions.map((item) => `- ${item}`),
      '',
      '**Visual Reference Notes**:',
      ...character.notes.map((item) => `- ${item}`),
      '',
      '---',
      ''
    )
  }

  lines.push(
    '## Reference Sheet Prompt',
    '',
    `Character reference sheet in ${art} style, ${COMIC_STYLE_DESCRIPTIONS[art]}`,
    `Tone direction: ${COMIC_TONE_DESCRIPTIONS[tone]}`,
    '',
    ...characters.map((character) => `- ${character.name}: ${character.role}; ${character.appearance.join('；')}; ${character.costume.join('；')}`),
    '',
    'White background, clear labels under each character, front view plus expression variations.',
    ''
  )

  return lines.join('\n')
}

function buildAnalysisMarkdown(markdown: string, manifest: ProjectManifest, pagePlans: DerivedPagePlan[]) {
  const title = manifest.title
  const language = manifest.language === 'auto' ? detectLanguage(markdown) : manifest.language
  const themes = splitSections(markdown)
    .slice(0, 4)
    .map((section) => section.title)
  const introParagraphs = readFirstParagraphs(markdown, 3)

  return [
    '---',
    `title: "${title}"`,
    `topic: "${title}"`,
    `time_span: ""`,
    `source_language: "${detectLanguage(markdown)}"`,
    `user_language: "${language}"`,
    `aspect_ratio: "${manifest.aspect}"`,
    `recommended_page_count: ${pagePlans.length}`,
    `recommended_art: "${manifest.art}"`,
    `recommended_tone: "${manifest.tone}"`,
    '---',
    '',
    `# ${title} - Analysis`,
    '',
    '## Target Audience',
    `- ${inferAudience(markdown)}`,
    '- Readers who want a visual summary they can grasp quickly.',
    '',
    '## Value Proposition',
    ...introParagraphs.map((paragraph) => `- ${truncateText(paragraph, 120)}`),
    '',
    '## Core Themes',
    ...themes.map((theme) => `- ${theme}`),
    '',
    '## Key Figures & Story Arcs',
    '- 小导：代表读者的提问与理解路径。',
    '- 阿博：负责解释、连接章节与给出方法。',
    `- ${title.replace(/[《》]/g, '') || '主题精灵'}：作为核心主题的可视化化身。`,
    '',
    '## Recommended Approaches',
    `- Narrative approach: ${inferNarrativeApproach(markdown)}`,
    `- Layout: ${manifest.layout}`,
    `- Art style: ${manifest.art}`,
    `- Tone: ${manifest.tone}`,
    '',
  ].join('\n')
}

function buildStoryboardMarkdown(markdown: string, manifest: ProjectManifest, pagePlans: DerivedPagePlan[]) {
  const language = manifest.language === 'auto' ? detectLanguage(markdown) : manifest.language

  const lines = [
    '---',
    `title: "${manifest.title}"`,
    `topic: "${manifest.title}"`,
    `time_span: ""`,
    `narrative_approach: "${inferNarrativeApproach(markdown)}"`,
    `recommended_style: "${manifest.art}"`,
    `recommended_layout: "${manifest.layout}"`,
    `aspect_ratio: "${manifest.aspect}"`,
    `language: "${language}"`,
    `page_count: ${pagePlans.length}`,
    `generated: "${nowIso()}"`,
    '---',
    '',
    `# ${manifest.title} - Knowledge Comic Storyboard`,
    '',
    `**Character Reference**: characters/characters.png`,
    '',
    '---',
    '',
  ]

  for (const page of pagePlans) {
    if (page.pageNumber === 0) {
      lines.push(
        '## Cover',
        '',
        `**Filename**: ${page.imageFilename}`,
        `**Core Message**: ${page.summary}`,
        '',
        '**Visual Design**:',
        '- Title typography should clearly express the article theme',
        '- Main visual should combine the explainer characters with the topic embodiment',
        '- Keep strong hierarchy and room for subtitle / hook',
        '',
        '**Visual Prompt**:',
        `Create a comic cover for "${manifest.title}" in ${manifest.art} style with ${manifest.tone} tone. ${page.summary}`,
        '',
        '---',
        ''
      )
      continue
    }

    lines.push(
      `## Page ${page.pageNumber} / ${pagePlans.length - 1}`,
      '',
      `**Filename**: ${page.imageFilename}`,
      `**Layout**: ${manifest.layout}`,
      `**Narrative Layer**: Main narrative`,
      `**Core Message**: ${page.summary}`,
      '',
      '### Panel Layout',
      '',
      `**Panel Count**: ${page.panelCount}`,
      `**Layout Type**: ${manifest.layout}`,
      ''
    )

    for (const [panelIndex, panel] of page.panels.entries()) {
      lines.push(
        `#### Panel ${panelIndex + 1} (Position: ${panelIndex + 1})`,
        '',
        `**Scene**: ${page.title}`,
        '**Image Description**:',
        `- Camera angle: ${panelIndex === 0 ? 'wide shot' : panelIndex === page.panels.length - 1 ? 'close-up' : 'eye level'}`,
        `- Characters: 小导, 阿博, and the theme character reacting to "${page.title}"`,
        `- Environment: ${panel.description}`,
        `- Lighting: match ${manifest.tone} tone`,
        `- Color tone: align with ${manifest.art}`,
        '',
        '**Text Elements**:',
        `- Narrator box: "${truncateText(panel.description, 80)}"`,
        '',
      )
    }

    lines.push(`**Page Hook**: Lead naturally into the next page or section.`, '', '**Visual Prompt**:', `Full comic page for "${page.title}". ${page.summary}`, '', '---', '')
  }

  return lines.join('\n')
}

function buildPromptContent(page: DerivedPagePlan, manifest: ProjectManifest, charactersMarkdown: string) {
  const characterRef = charactersMarkdown
    .split('## Reference Sheet Prompt')[0]
    .replace(/^# Character Definitions.*$/m, '')
    .trim()

  const promptLines = [
    `# ${page.pageNumber === 0 ? 'Cover' : `Page ${page.pageNumber}`} Prompt`,
    '',
    '## Character Reference (maintain consistency)',
    characterRef,
    '',
    '## Page Content',
    `- Page title: ${page.title}`,
    `- Layout: ${manifest.layout}`,
    `- Aspect ratio: ${manifest.aspect}`,
    `- Art style: ${manifest.art}`,
    `- Tone: ${manifest.tone}`,
    `- Summary: ${page.summary}`,
    '',
    '## Panel Breakdown',
    ...page.panels.map((panel, index) => `- Panel ${index + 1}: ${panel.description}`),
    '',
    '## Generation Prompt',
    `Create a ${page.pageNumber === 0 ? 'cover' : 'comic page'} in ${manifest.art} style with ${manifest.tone} tone.`,
    `Use ${manifest.layout} panel rhythm and keep the page readable in ${manifest.aspect}.`,
    `Main topic: ${page.title}.`,
    `Summary: ${page.summary}.`,
    `The three recurring characters must remain visually stable across pages.`,
    'Large readable Chinese text only when needed, avoid clutter, and maintain comic storytelling clarity.',
    '',
  ]

  return promptLines.join('\n')
}

function buildAnalysisThemes(markdown: string) {
  const sections = splitSections(markdown).slice(0, 5)
  return sections.length ? sections.map((section) => section.title) : [extractTitle(markdown)]
}

function isProviderConfigured(provider: Exclude<ImageProvider, 'auto'>, env: ImageEnvConfig) {
  if (provider === 'grsai') return Boolean(env.GRSAI_API_KEY)
  if (provider === 'google') return Boolean(env.GOOGLE_API_KEY || env.GEMINI_API_KEY)
  if (provider === 'openai') return Boolean(env.OPENAI_API_KEY)
  if (provider === 'dashscope') return Boolean(env.DASHSCOPE_API_KEY)
  return false
}

function chooseProvider(preferred: ImageProvider | undefined, env: ImageEnvConfig): ImageProvider {
  if (preferred && preferred !== 'auto') {
    return isProviderConfigured(preferred, env) ? preferred : 'auto'
  }
  if (env.GOOGLE_API_KEY || env.GEMINI_API_KEY) return 'google'
  if (env.OPENAI_API_KEY) return 'openai'
  if (env.DASHSCOPE_API_KEY) return 'dashscope'
  if (env.GRSAI_API_KEY) return 'grsai'
  return 'auto'
}

async function readImageEnv(): Promise<ImageEnvConfig> {
  const paths = getSkillPaths()
  const merged = await readMergedEnvFiles([
    join(homedir(), '.baoyu-skills', '.env'),
    join(paths.workspaceSkillsRoot, '..', '.env.local'),
    paths.imageEnvPath,
  ])

  return {
    GRSAI_API_KEY: merged.GRSAI_API_KEY || process.env.GRSAI_API_KEY || '',
    GRSAI_BASE_URL: merged.GRSAI_BASE_URL || process.env.GRSAI_BASE_URL || '',
    GRSAI_IMAGE_MODEL: merged.GRSAI_IMAGE_MODEL || process.env.GRSAI_IMAGE_MODEL || '',
    GOOGLE_API_KEY: merged.GOOGLE_API_KEY || process.env.GOOGLE_API_KEY || '',
    GEMINI_API_KEY: merged.GEMINI_API_KEY || process.env.GEMINI_API_KEY || '',
    GOOGLE_IMAGE_MODEL: merged.GOOGLE_IMAGE_MODEL || process.env.GOOGLE_IMAGE_MODEL || '',
    OPENAI_API_KEY: merged.OPENAI_API_KEY || process.env.OPENAI_API_KEY || '',
    OPENAI_IMAGE_MODEL: merged.OPENAI_IMAGE_MODEL || process.env.OPENAI_IMAGE_MODEL || '',
    DASHSCOPE_API_KEY: merged.DASHSCOPE_API_KEY || process.env.DASHSCOPE_API_KEY || '',
    DASHSCOPE_IMAGE_MODEL: merged.DASHSCOPE_IMAGE_MODEL || process.env.DASHSCOPE_IMAGE_MODEL || '',
    COMIC_UPLOAD_ENDPOINT: merged.COMIC_UPLOAD_ENDPOINT || process.env.COMIC_UPLOAD_ENDPOINT || '',
    COMIC_UPLOAD_BEARER_TOKEN: merged.COMIC_UPLOAD_BEARER_TOKEN || process.env.COMIC_UPLOAD_BEARER_TOKEN || '',
  }
}

async function readComicPreferencesFile() {
  const paths = getSkillPaths()
  if (!existsSync(paths.comicPreferencesPath)) {
    return DEFAULT_COMIC_PREFERENCES
  }

  const raw = await readFile(paths.comicPreferencesPath, 'utf-8')
  const yaml = raw.match(/^---\s*([\s\S]*?)\s*---/m)?.[1] || ''
  const lines = yaml.split(/\r?\n/)
  const next = { ...DEFAULT_COMIC_PREFERENCES }
  let section = ''

  for (const line of lines) {
    if (!line.trim()) continue

    if (!line.startsWith('  ')) {
      const match = line.match(/^([A-Za-z_]+):\s*(.*)$/)
      if (!match) continue
      section = match[2].trim() ? '' : match[1]

      const topValue = match[2].trim().replace(/['"]/g, '')
      if (match[1] === 'preferred_art') next.preferredArt = (topValue === 'null' ? 'auto' : topValue || 'auto') as ComicPreferences['preferredArt']
      if (match[1] === 'preferred_tone') next.preferredTone = (topValue === 'null' ? 'auto' : topValue || 'auto') as ComicPreferences['preferredTone']
      if (match[1] === 'preferred_layout') next.preferredLayout = (topValue === 'null' ? 'auto' : topValue || 'auto') as ComicPreferences['preferredLayout']
      if (match[1] === 'preferred_aspect') next.preferredAspect = (topValue === 'null' ? 'auto' : topValue || 'auto') as ComicPreferences['preferredAspect']
      if (match[1] === 'language') next.language = (topValue === 'null' ? 'auto' : topValue || 'auto') as ComicLanguage
      continue
    }

    const nested = line.match(/^\s{2}([A-Za-z_]+):\s*(.*)$/)
    if (!nested) continue
    const value = nested[2].trim().replace(/['"]/g, '')

    if (section === 'watermark') {
      if (nested[1] === 'enabled') next.watermarkEnabled = value === 'true'
      if (nested[1] === 'content') next.watermarkContent = value === 'null' ? '' : value
      if (nested[1] === 'position') next.watermarkPosition = (value || 'bottom-right') as ComicPreferences['watermarkPosition']
    }
  }

  return next
}

async function writeComicPreferencesFile(preferences: ComicPreferences) {
  const paths = getSkillPaths()
  await mkdir(join(paths.localSkillConfigRoot, 'baoyu-comic'), { recursive: true })
  const content = [
    '---',
    'version: 2',
    'watermark:',
    `  enabled: ${preferences.watermarkEnabled ? 'true' : 'false'}`,
    `  content: "${preferences.watermarkContent.replace(/"/g, '\\"')}"`,
    `  position: ${preferences.watermarkPosition}`,
    `preferred_art: ${preferences.preferredArt === 'auto' ? 'null' : preferences.preferredArt}`,
    `preferred_tone: ${preferences.preferredTone === 'auto' ? 'null' : preferences.preferredTone}`,
    `preferred_layout: ${preferences.preferredLayout === 'auto' ? 'null' : preferences.preferredLayout}`,
    `preferred_aspect: ${preferences.preferredAspect === 'auto' ? 'null' : `"${preferences.preferredAspect}"`}`,
    `language: ${preferences.language === 'auto' ? 'null' : preferences.language}`,
    'character_presets: []',
    '---',
    '',
  ].join('\n')
  await writeFile(paths.comicPreferencesPath, content, 'utf-8')
}

async function checkBunAvailable() {
  try {
    const result = await runCommand(NPX_COMMAND, ['-y', 'bun', '--version'], {
      cwd: getSkillPaths().workspaceSkillsRoot,
      shell: process.platform === 'win32',
    })
    const version = result.stdout.trim() || result.stderr.trim()
    return {
      available: result.exitCode === 0,
      version,
    }
  } catch {
    return {
      available: false,
      version: '',
    }
  }
}

async function readProjectManifest(projectPath: string): Promise<ProjectManifest> {
  const manifestPath = join(projectPath, 'project.json')
  const raw = await readFile(manifestPath, 'utf-8')
  return JSON.parse(raw) as ProjectManifest
}

async function writeProjectManifest(projectPath: string, manifest: ProjectManifest) {
  await writeFile(join(projectPath, 'project.json'), JSON.stringify(manifest, null, 2), 'utf-8')
}

async function loadProjectContext(projectPath: string): Promise<ComicProjectContext> {
  const manifest = await readProjectManifest(projectPath)
  const sourceMarkdown = await readFile(manifest.sourcePath, 'utf-8')
  return {
    manifest,
    projectPath,
    sourceMarkdown,
    pagePlans: derivePagePlans(sourceMarkdown, manifest.title, manifest.layout),
  }
}

async function runBunScript(scriptPath: string, args: string[], env: Record<string, string>) {
  return runCommand(NPX_COMMAND, ['-y', 'bun', scriptPath, '--', ...args], {
    cwd: getSkillPaths().workspaceSkillsRoot,
    env,
    shell: process.platform === 'win32',
  })
}

function createUniqueProjectPath(title: string) {
  const paths = getSkillPaths()
  const slug = createSlug(title)
  let finalSlug = slug
  let projectPath = join(paths.comicOutputRoot, finalSlug)

  if (existsSync(projectPath)) {
    const stamp = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14)
    finalSlug = `${slug}-${stamp}`
    projectPath = join(paths.comicOutputRoot, finalSlug)
  }

  return { slug: finalSlug, projectPath }
}

async function ensureProjectStructure(projectPath: string) {
  await mkdir(projectPath, { recursive: true })
  await mkdir(join(projectPath, 'prompts'), { recursive: true })
  await mkdir(join(projectPath, 'characters'), { recursive: true })
}

async function writeAnalysisStage(context: ComicProjectContext) {
  const analysisMarkdown = buildAnalysisMarkdown(context.sourceMarkdown, context.manifest, context.pagePlans)
  await writeFile(join(context.projectPath, 'analysis.md'), analysisMarkdown, 'utf-8')
}

async function writeStoryboardStage(context: ComicProjectContext) {
  const characters = createCharacterDefinitions(context.manifest.title, context.manifest.art)
  const charactersMarkdown = formatCharacterMarkdown(context.manifest.title, context.manifest.art, context.manifest.tone, characters)
  const storyboardMarkdown = buildStoryboardMarkdown(context.sourceMarkdown, context.manifest, context.pagePlans)
  await writeFile(join(context.projectPath, 'characters', 'characters.md'), charactersMarkdown, 'utf-8')
  await writeFile(join(context.projectPath, 'storyboard.md'), storyboardMarkdown, 'utf-8')
}

async function writePromptStage(context: ComicProjectContext) {
  const charactersMarkdown = await readFile(join(context.projectPath, 'characters', 'characters.md'), 'utf-8')
  for (const page of context.pagePlans) {
    const promptPath = join(context.projectPath, 'prompts', page.filename)
    await writeFile(promptPath, buildPromptContent(page, context.manifest, charactersMarkdown), 'utf-8')
  }
}

function buildImageEnvForCommand(env: ImageEnvConfig) {
  return {
    GRSAI_API_KEY: env.GRSAI_API_KEY,
    GRSAI_BASE_URL: env.GRSAI_BASE_URL,
    GRSAI_IMAGE_MODEL: env.GRSAI_IMAGE_MODEL,
    GOOGLE_API_KEY: env.GOOGLE_API_KEY,
    GEMINI_API_KEY: env.GEMINI_API_KEY,
    GOOGLE_IMAGE_MODEL: env.GOOGLE_IMAGE_MODEL,
    OPENAI_API_KEY: env.OPENAI_API_KEY,
    OPENAI_IMAGE_MODEL: env.OPENAI_IMAGE_MODEL,
    DASHSCOPE_API_KEY: env.DASHSCOPE_API_KEY,
    DASHSCOPE_IMAGE_MODEL: env.DASHSCOPE_IMAGE_MODEL,
  }
}

async function uploadCharacterReference(filePath: string, env: ImageEnvConfig) {
  if (!env.COMIC_UPLOAD_ENDPOINT) return ''

  const bytes = await readFile(filePath)
  const form = new FormData()
  form.append('file', new Blob([bytes]), basename(filePath))

  const response = await fetch(env.COMIC_UPLOAD_ENDPOINT, {
    method: 'POST',
    headers: env.COMIC_UPLOAD_BEARER_TOKEN
      ? {
          Authorization: `Bearer ${env.COMIC_UPLOAD_BEARER_TOKEN}`,
        }
      : undefined,
    body: form,
  })

  if (!response.ok) {
    throw new Error(`Upload failed (${response.status})`)
  }

  const parsed = (await response.json()) as { url?: string }
  if (!parsed.url) {
    throw new Error('Upload response missing url')
  }

  return parsed.url
}

async function generateCharacterSheet(context: ComicProjectContext, env: ImageEnvConfig, provider: ImageProvider) {
  const paths = getSkillPaths()
  const characterPromptPath = join(context.projectPath, 'characters', 'characters.md')
  const characterImagePath = context.manifest.characterReferencePath
  const args = [
    paths.imageGenScriptPath,
    '--promptfiles',
    characterPromptPath,
    '--image',
    characterImagePath,
    '--provider',
    provider,
    '--ar',
    '4:3',
    '--json',
  ]

  const result = await runBunScript(paths.imageGenScriptPath, args.slice(1), buildImageEnvForCommand(env))
  if (result.exitCode !== 0 || !existsSync(characterImagePath)) {
    throw new Error(result.stderr || result.stdout || 'Failed to generate character sheet')
  }
}

async function generatePageImage(payload: {
  projectPath: string
  promptPath: string
  imagePath: string
  aspect: ComicAspectRatio
  provider: ImageProvider
  env: ImageEnvConfig
  characterReferencePath: string
  characterReferenceUrl?: string
}) {
  const paths = getSkillPaths()
  const args = [
    paths.imageGenScriptPath,
    '--promptfiles',
    payload.promptPath,
    '--image',
    payload.imagePath,
    '--provider',
    payload.provider,
    '--ar',
    payload.aspect,
    '--json',
  ]

  if (payload.provider === 'google' || payload.provider === 'openai') {
    args.push('--ref', payload.characterReferencePath)
  }

  if (payload.provider === 'grsai' && payload.characterReferenceUrl) {
    args.push('--ref-url', payload.characterReferenceUrl)
  }

  const result = await runBunScript(paths.imageGenScriptPath, args.slice(1), buildImageEnvForCommand(payload.env))
  if (result.exitCode !== 0 || !existsSync(payload.imagePath)) {
    throw new Error(result.stderr || result.stdout || `Failed to generate ${basename(payload.imagePath)}`)
  }
}

async function mergeComicPdf(projectPath: string) {
  const paths = getSkillPaths()
  const result = await runBunScript(paths.comicMergePdfScriptPath, [projectPath], {})
  if (result.exitCode !== 0) {
    throw new Error(result.stderr || result.stdout || 'Failed to merge comic PDF')
  }
}

function summarizeProject(projectPath: string, manifest: ProjectManifest): ComicProjectSummary {
  const coverFile =
    existsSync(join(projectPath, `00-cover-${manifest.slug}.png`))
      ? join(projectPath, `00-cover-${manifest.slug}.png`)
      : existsSync(join(projectPath, `00-cover-${createSlug(manifest.title)}.png`))
        ? join(projectPath, `00-cover-${createSlug(manifest.title)}.png`)
        : undefined
  return {
    projectPath,
    slug: manifest.slug,
    title: manifest.title,
    provider: manifest.provider,
    art: manifest.art,
    tone: manifest.tone,
    layout: manifest.layout,
    aspect: manifest.aspect,
    language: manifest.language,
    stage: manifest.stage,
    pageCount: manifest.pageCount,
    imageCount: manifest.imageCount,
    updatedAt: manifest.updatedAt,
    pdfPath: manifest.pdfPath,
    coverPath: coverFile,
  }
}

async function buildProjectDetail(projectPath: string): Promise<ComicProjectDetail> {
  const manifest = await readProjectManifest(projectPath)
  const sourceMarkdown = existsSync(manifest.sourcePath) ? await readFile(manifest.sourcePath, 'utf-8') : ''
  const analysisPath = join(projectPath, 'analysis.md')
  const storyboardPath = join(projectPath, 'storyboard.md')
  const charactersPath = join(projectPath, 'characters', 'characters.md')
  const promptsDir = join(projectPath, 'prompts')
  const promptFiles: ComicPromptFile[] = existsSync(promptsDir)
    ? (
        await Promise.all(
          (await readdir(promptsDir))
            .filter((file) => file.endsWith('.md'))
            .sort()
            .map(async (file) => {
              const path = join(promptsDir, file)
              return {
                name: file,
                path,
                content: await readFile(path, 'utf-8'),
                pageNumber: Number.parseInt(file.slice(0, 2), 10) || 0,
              }
            })
        )
      )
    : []

  const pages: ComicPageItem[] = promptFiles.map((promptFile) => {
    const imagePath = join(projectPath, promptFile.name.replace(/\.md$/i, '.png'))
    return {
      pageNumber: promptFile.pageNumber,
      title: promptFile.name.startsWith('00-') ? '封面' : basename(promptFile.name, '.md'),
      imagePath,
      promptPath: promptFile.path,
      promptContent: promptFile.content,
      ready: existsSync(imagePath),
    }
  })

  const summary = summarizeProject(projectPath, manifest)
  return {
    ...summary,
    sourcePath: manifest.sourcePath,
    sourceMarkdown,
    analysisMarkdown: existsSync(analysisPath) ? await readFile(analysisPath, 'utf-8') : '',
    storyboardMarkdown: existsSync(storyboardPath) ? await readFile(storyboardPath, 'utf-8') : '',
    charactersMarkdown: existsSync(charactersPath) ? await readFile(charactersPath, 'utf-8') : '',
    promptFiles,
    pages,
    characterReferencePath: existsSync(manifest.characterReferencePath) ? manifest.characterReferencePath : undefined,
    characterReferenceUrl: manifest.characterReferenceUrl,
  }
}

async function refreshManifestCounts(projectPath: string) {
  const manifest = await readProjectManifest(projectPath)
  const files = await readdir(projectPath)
  manifest.imageCount = files.filter((file) => /^(\d+)-(cover|page)-.+\.(png|jpg|jpeg)$/i.test(file)).length
  manifest.updatedAt = nowIso()
  await writeProjectManifest(projectPath, manifest)
  return manifest
}

async function executeComicStage(projectPath: string, stage: ComicStage, providerOverride?: ImageProvider, pageSubset?: number[]) {
  const env = await readImageEnv()
  const context = await loadProjectContext(projectPath)
  const manifest = context.manifest
  const needsImageProvider = stage === 'images'
  const resolvedProvider = needsImageProvider ? chooseProvider(providerOverride || manifest.provider, env) : manifest.provider

  if (needsImageProvider && resolvedProvider === 'auto') {
    throw new Error('当前选中的图像 provider 未配置可用 key，请先在配置中心完成图像生成配置。')
  }

  if (needsImageProvider) {
    manifest.provider = resolvedProvider
  }
  manifest.stage = stage
  manifest.updatedAt = nowIso()
  await writeProjectManifest(projectPath, manifest)

  if (stage === 'analysis') {
    await writeAnalysisStage(context)
    updateComicStatus({ message: 'analysis.md 已生成。' })
    return
  }

  if (!existsSync(join(projectPath, 'analysis.md'))) {
    await writeAnalysisStage(context)
  }

  if (stage === 'storyboard') {
    await writeStoryboardStage(context)
    updateComicStatus({ message: 'storyboard.md 与 characters.md 已生成。' })
    return
  }

  if (!existsSync(join(projectPath, 'storyboard.md')) || !existsSync(join(projectPath, 'characters', 'characters.md'))) {
    await writeStoryboardStage(context)
  }

  if (stage === 'prompts') {
    await writePromptStage(context)
    updateComicStatus({ message: 'prompts 已生成。' })
    return
  }

  if ((stage === 'images' || stage === 'pdf') && !(await stat(join(projectPath, 'prompts')).catch(() => null))) {
    await writePromptStage(context)
  }

  if (stage === 'images' || stage === 'pdf') {
    const characterReferencePath = manifest.characterReferencePath
    const needsCharacterSheet = resolvedProvider !== 'grsai' || Boolean(env.COMIC_UPLOAD_ENDPOINT)

    let characterReferenceUrl = ''
    if (needsCharacterSheet && !existsSync(characterReferencePath)) {
      updateComicStatus({
        message: '正在生成角色参考图...',
        currentTitle: 'characters.png',
      })
      await generateCharacterSheet(context, env, resolvedProvider)
    }

    if (resolvedProvider === 'grsai' && env.COMIC_UPLOAD_ENDPOINT) {
      try {
        characterReferenceUrl = await uploadCharacterReference(characterReferencePath, env)
        manifest.characterReferenceUrl = characterReferenceUrl
        await writeProjectManifest(projectPath, manifest)
      } catch (error) {
        pushLog('comic', `角色参考图上传失败，回退为纯 prompt 一致性：${error instanceof Error ? error.message : String(error)}`)
      }
    } else if (resolvedProvider === 'grsai') {
      pushLog('comic', '当前未配置角色图上传，直接使用 prompts 内嵌角色描述进行并发出图。')
    }

    const promptFiles = await readdir(join(projectPath, 'prompts'))
    const promptTargets = promptFiles
      .filter((file) => file.endsWith('.md'))
      .sort()
      .filter((file) => !pageSubset?.length || pageSubset.includes(Number.parseInt(file.slice(0, 2), 10) || 0))

    updateComicStatus({
      totalPages: promptTargets.length,
      completedPages: 0,
      successCount: 0,
      failureCount: 0,
      failedPages: [],
      currentPage: null,
      currentTitle: '',
      provider: resolvedProvider,
      concurrency: Math.min(COMIC_IMAGE_CONCURRENCY, Math.max(promptTargets.length, 1)),
    })

    const failedPages: number[] = []
    let nextIndex = 0
    let completedCount = 0
    let successCount = 0

    const worker = async () => {
      while (true) {
        const index = nextIndex++
        if (index >= promptTargets.length) return

        const promptFile = promptTargets[index]
        const pageNumber = Number.parseInt(promptFile.slice(0, 2), 10) || 0
        const promptPath = join(projectPath, 'prompts', promptFile)
        const imagePath = join(projectPath, promptFile.replace(/\.md$/i, '.png'))
        const promptContent = await readFile(promptPath, 'utf-8')

        updateComicStatus({
        currentPage: pageNumber,
        currentTitle: promptFile,
        message: `正在生成第 ${pageNumber} 页：${promptFile}`,
      })
      pushLog('comic', `开始生成页面 ${pageNumber}: ${promptFile}`)

      try {
        await generatePageImage({
            projectPath,
            promptPath,
            imagePath,
            aspect: manifest.aspect,
            provider: resolvedProvider,
            env,
            characterReferencePath,
            characterReferenceUrl,
          })
          completedCount += 1
          successCount += 1
        updateComicStatus({
          completedPages: completedCount,
          successCount,
          failureCount: failedPages.length,
          message: `已生成 ${completedCount}/${promptTargets.length} 页`,
        })
        pushLog('comic', `页面生成成功 ${pageNumber}: ${promptFile}`)
      } catch (error) {
        completedCount += 1
        failedPages.push(pageNumber)
          pushLog('comic', `页面生成失败 ${promptFile}: ${error instanceof Error ? error.message : String(error)}\n${promptContent}`)
          updateComicStatus({
            completedPages: completedCount,
            successCount,
            failureCount: failedPages.length,
            failedPages: [...failedPages],
            message: `页面生成部分失败，已完成 ${completedCount}/${promptTargets.length} 页`,
          })
        }
      }
    }

    await Promise.all(
      Array.from(
        { length: Math.min(COMIC_IMAGE_CONCURRENCY, Math.max(promptTargets.length, 1)) },
        () => worker()
      )
    )

    await refreshManifestCounts(projectPath)

    if (stage === 'images') {
      return
    }
  }

  if (stage === 'pdf') {
    await mergeComicPdf(projectPath)
    const pdfPath = join(projectPath, `${basename(projectPath)}.pdf`)
    const manifestAfterPdf = await readProjectManifest(projectPath)
    manifestAfterPdf.pdfPath = pdfPath
    manifestAfterPdf.stage = 'pdf'
    manifestAfterPdf.updatedAt = nowIso()
    await writeProjectManifest(projectPath, manifestAfterPdf)
    updateComicStatus({
      message: '漫画 PDF 已生成。',
    })
  }
}

export async function getComicEnvironmentStatus(): Promise<ComicEnvironmentStatus> {
  const paths = getSkillPaths()
  const env = await readImageEnv()
  const bun = await checkBunAvailable()
  const availableProviders: Exclude<ImageProvider, 'auto'>[] = []
  if (env.GRSAI_API_KEY) availableProviders.push('grsai')
  if (env.GOOGLE_API_KEY || env.GEMINI_API_KEY) availableProviders.push('google')
  if (env.OPENAI_API_KEY) availableProviders.push('openai')
  if (env.DASHSCOPE_API_KEY) availableProviders.push('dashscope')

  const imageGenAvailable = existsSync(paths.imageGenScriptPath)
  const comicSkillAvailable = existsSync(paths.comicSkillDir)
  const preferences = existsSync(paths.comicPreferencesPath)
  const message = !imageGenAvailable
    ? '未找到 baoyu-image-gen。'
    : !comicSkillAvailable
      ? '未找到 baoyu-comic。'
      : !bun.available
        ? '未检测到 bun 运行时。'
        : availableProviders.length
          ? `可用 provider：${availableProviders.join(', ')}`
          : '已找到技能，但还未配置任何图像 provider key。'

  return {
    skillReady: imageGenAvailable && comicSkillAvailable && bun.available,
    bunAvailable: bun.available,
    bunVersion: bun.version || undefined,
    imageGenAvailable,
    preferencesInitialized: preferences,
    comicSkillPath: paths.comicSkillDir,
    imageGenSkillPath: paths.imageGenDir,
    imageEnvPath: paths.imageEnvPath,
    preferencesPath: paths.comicPreferencesPath,
    comicOutputRoot: paths.comicOutputRoot,
    uploadConfigured: Boolean(env.COMIC_UPLOAD_ENDPOINT),
    availableProviders,
    message: preferences ? message : `${message} 尚未初始化漫画偏好。`,
  }
}

export async function getComicPreferences(): Promise<OperationResult<ComicPreferences>> {
  const exists = existsSync(getSkillPaths().comicPreferencesPath)
  const data = await readComicPreferencesFile()
  return {
    success: true,
    message: exists ? '已读取漫画偏好。' : '当前还没有漫画偏好，已使用默认值。',
    data,
  }
}

export async function saveComicPreferences(payload: ComicPreferences): Promise<OperationResult<ComicPreferences>> {
  await writeComicPreferencesFile(payload)
  pushLog('comic', '已保存漫画偏好')
  return {
    success: true,
    message: '漫画偏好已保存。',
    data: payload,
  }
}

export async function createComicProject(payload: {
  markdown: string
  title?: string
  sourcePath?: string
  provider?: ImageProvider
  art: ComicArtStyle
  tone: ComicTone
  layout: ComicLayout
  aspect: ComicAspectRatio
  language: ComicLanguage
}): Promise<OperationResult<ComicProjectDetail>> {
  const paths = getSkillPaths()
  const title = sanitizeName(payload.title?.trim() || extractTitle(payload.markdown))
  const { slug, projectPath } = createUniqueProjectPath(title)
  await mkdir(paths.comicOutputRoot, { recursive: true })
  await ensureProjectStructure(projectPath)

  const sourcePath = join(projectPath, `source-${slug}.md`)
  await writeFile(sourcePath, payload.markdown, 'utf-8')

  const manifest: ProjectManifest = {
    version: 1,
    slug,
    title,
    provider: payload.provider || 'auto',
    art: payload.art,
    tone: payload.tone,
    layout: payload.layout,
    aspect: payload.aspect,
    language: payload.language,
    stage: 'idle',
    pageCount: derivePagePlans(payload.markdown, title, payload.layout).length,
    imageCount: 0,
    sourcePath,
    characterReferencePath: join(projectPath, 'characters', 'characters.png'),
    createdAt: nowIso(),
    updatedAt: nowIso(),
  }

  await writeProjectManifest(projectPath, manifest)
  pushLog('comic', `已创建漫画项目：${projectPath}`)

  return {
    success: true,
    message: '漫画项目已创建。',
    data: await buildProjectDetail(projectPath),
  }
}

export function getComicTaskStatus(): ComicTaskStatus {
  return currentComicStatus
}

export async function listComicProjects(): Promise<OperationResult<ComicProjectSummary[]>> {
  const paths = getSkillPaths()
  if (!existsSync(paths.comicOutputRoot)) {
    return {
      success: true,
      message: '当前还没有知识漫画项目。',
      data: [],
    }
  }

  const projects = await readdir(paths.comicOutputRoot, { withFileTypes: true })
  const summaries: ComicProjectSummary[] = []
  for (const entry of projects) {
    if (!entry.isDirectory()) continue
    const projectPath = join(paths.comicOutputRoot, entry.name)
    const manifestPath = join(projectPath, 'project.json')
    if (!existsSync(manifestPath)) continue
    const manifest = await readProjectManifest(projectPath)
    summaries.push(summarizeProject(projectPath, manifest))
  }

  summaries.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))

  return {
    success: true,
    message: summaries.length ? '已加载漫画项目列表。' : '当前还没有知识漫画项目。',
    data: summaries,
  }
}

export async function getComicProjectDetail(projectPath: string): Promise<OperationResult<ComicProjectDetail>> {
  if (!existsSync(projectPath)) {
    return {
      success: false,
      message: '找不到指定的漫画项目目录。',
    }
  }

  return {
    success: true,
    message: '已加载漫画项目详情。',
    data: await buildProjectDetail(projectPath),
  }
}

export async function importCharacterReference(payload: {
  projectPath: string
  sourcePath: string
}): Promise<OperationResult<ComicProjectDetail>> {
  if (!existsSync(payload.projectPath)) {
    return {
      success: false,
      message: '找不到指定的漫画项目目录。',
    }
  }

  if (!existsSync(payload.sourcePath)) {
    return {
      success: false,
      message: '找不到所选的角色参考图片。',
    }
  }

  const manifest = await readProjectManifest(payload.projectPath)
  const env = await readImageEnv()
  const nextExt = extname(payload.sourcePath) || '.png'
  const nextReferencePath = join(payload.projectPath, 'characters', `characters${nextExt.toLowerCase()}`)

  await mkdir(join(payload.projectPath, 'characters'), { recursive: true })

  if (manifest.characterReferencePath && manifest.characterReferencePath !== nextReferencePath && existsSync(manifest.characterReferencePath)) {
    await rm(manifest.characterReferencePath, { force: true })
  }

  await copyFile(payload.sourcePath, nextReferencePath)

  manifest.characterReferencePath = nextReferencePath
  manifest.updatedAt = nowIso()

  let message = '角色参考图已导入当前项目。'

  if (env.COMIC_UPLOAD_ENDPOINT) {
    try {
      const uploadedUrl = await uploadCharacterReference(nextReferencePath, env)
      manifest.characterReferenceUrl = uploadedUrl
      message = '角色参考图已导入并上传，可用于远程参考图链路。'
    } catch (error) {
      manifest.characterReferenceUrl = undefined
      message = `角色参考图已导入，但自动上传失败：${error instanceof Error ? error.message : String(error)}`
      pushLog('comic', `角色参考图上传失败：${error instanceof Error ? error.message : String(error)}`)
    }
  } else {
    manifest.characterReferenceUrl = undefined
  }

  await writeProjectManifest(payload.projectPath, manifest)
  pushLog('comic', `已导入角色参考图：${nextReferencePath}`)

  return {
    success: true,
    message,
    data: await buildProjectDetail(payload.projectPath),
  }
}

export async function runComicStage(payload: {
  projectPath: string
  stage: ComicStage
  provider?: ImageProvider
}): Promise<OperationResult<ComicTaskStatus>> {
  if (currentComicStatus.running) {
    return {
      success: false,
      message: '当前已有漫画任务在运行，请等待完成。',
      data: currentComicStatus,
    }
  }

  currentComicStatus = createInitialComicStatus()
  updateComicStatus({
    running: true,
    stage: payload.stage,
    projectPath: payload.projectPath,
    provider: payload.provider || 'auto',
    concurrency: payload.stage === 'images' ? COMIC_IMAGE_CONCURRENCY : 1,
    message: `正在执行 ${payload.stage} 阶段...`,
  })

  const isImmediateStage = payload.stage === 'analysis' || payload.stage === 'storyboard' || payload.stage === 'prompts'

  if (isImmediateStage) {
    try {
      await executeComicStage(payload.projectPath, payload.stage, payload.provider)
      const manifest = await readProjectManifest(payload.projectPath)
      updateComicStatus({
        running: false,
        provider: manifest.provider,
        message: currentComicStatus.message,
      })
      return {
        success: true,
        message: currentComicStatus.message,
        data: currentComicStatus,
      }
    } catch (error) {
      updateComicStatus({
        running: false,
        message: error instanceof Error ? error.message : '漫画任务异常结束。',
      })
      return {
        success: false,
        message: currentComicStatus.message,
        data: currentComicStatus,
      }
    }
  }

  void executeComicStage(payload.projectPath, payload.stage, payload.provider)
    .then(async () => {
      const manifest = await readProjectManifest(payload.projectPath)
      updateComicStatus({
        running: false,
        provider: manifest.provider,
        message: currentComicStatus.message,
      })
    })
    .catch((error) => {
      updateComicStatus({
        running: false,
        message: error instanceof Error ? error.message : '漫画任务异常结束。',
      })
    })

  return {
    success: true,
    message: currentComicStatus.message,
    data: currentComicStatus,
  }
}

export async function regenerateComicPages(payload: {
  projectPath: string
  pages: number[]
  provider?: ImageProvider
}): Promise<OperationResult<ComicTaskStatus>> {
  if (currentComicStatus.running) {
    return {
      success: false,
      message: '当前已有漫画任务在运行，请等待完成。',
      data: currentComicStatus,
    }
  }

  currentComicStatus = createInitialComicStatus()
  updateComicStatus({
    running: true,
    stage: 'images',
    projectPath: payload.projectPath,
    provider: payload.provider || 'auto',
    message: `正在重生成指定页面：${payload.pages.join(', ')}`,
  })

  void executeComicStage(payload.projectPath, 'images', payload.provider, payload.pages)
    .then(async () => {
      const manifest = await refreshManifestCounts(payload.projectPath)
      updateComicStatus({
        running: false,
        provider: manifest.provider,
        message: payload.pages.length ? `已重生成页面：${payload.pages.join(', ')}` : '已完成页面重生成。',
      })
    })
    .catch((error) => {
      updateComicStatus({
        running: false,
        message: error instanceof Error ? error.message : '页面重生成失败。',
      })
    })

  return {
    success: true,
    message: currentComicStatus.message,
    data: currentComicStatus,
  }
}

export async function mergeComicProjectPdf(payload: { projectPath: string }): Promise<OperationResult<ComicTaskStatus>> {
  return runComicStage({
    projectPath: payload.projectPath,
    stage: 'pdf',
  })
}
