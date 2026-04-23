import { existsSync } from 'node:fs'
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import type {
  AdvancedIllustrationStyle,
  AdvancedIllustrationType,
  BasicIllustrationStyle,
  CoverStylePreset,
  IllustrationAdvancedSettings,
  IllustrationAspectRatio,
  IllustrationDensity,
  IllustrationGallery,
  IllustrationGalleryImage,
  IllustrationGenerationResult,
  IllustrationMode,
  IllustrationPromptItem,
  IllustrationProvider,
  IllustrationSectionMode,
  IllustrationTaskTarget,
  IllustrationTaskStatus,
  OperationResult,
} from '../../src/types/contracts'
import { getSkillPaths } from '../utils/app-paths'
import { extractJsonObject, runCommand } from '../utils/command'
import { readMergedEnvFiles } from '../utils/env-files'
import { pushLog } from '../utils/logger'
import { getEnvironmentStatus } from './fetcher-service'

type ResolvedIllustrationType = Exclude<AdvancedIllustrationType, 'auto' | 'mixed'>
type CanonicalAdvancedStyle =
  | 'vector-illustration'
  | 'notion'
  | 'sketch'
  | 'warm'
  | 'minimal'
  | 'blueprint'
  | 'watercolor'
  | 'elegant'
  | 'editorial'
  | 'scientific'

type ParsedSection = {
  index: number
  title: string
  level: '##' | '###'
  body: string
}

type BaoyuPreferences = {
  language: 'zh' | 'en'
  watermark: {
    enabled: boolean
    content: string
    position: string
    opacity: number
  }
  preferredStyleName: string
  preferredStyleDescription: string
}

type NormalizedIllustrationPayload = {
  markdown: string
  title?: string
  target: IllustrationTaskTarget
  coverStylePreset: CoverStylePreset
  mode: IllustrationMode
  style: BasicIllustrationStyle
  provider?: 'auto' | Exclude<IllustrationProvider, 'none'>
  sectionMode: IllustrationSectionMode
  aspectRatio: IllustrationAspectRatio
  maxImages: number | null
  advanced: IllustrationAdvancedSettings
}

type PreparedIllustrationPlan = {
  articleTitle: string
  outputDir: string
  resolvedType: string
  resolvedStyle: string
  resolvedDensity: IllustrationDensity
  prompts: IllustrationPromptItem[]
  planPath: string
  outlinePath: string
  promptsPath: string
  promptsIndexPath: string
  resultsPath: string
}

type IllustrationTaskContext = {
  payload: NormalizedIllustrationPayload
  prompts: IllustrationPromptItem[]
  outputDir: string
  planPath: string
  outlinePath: string
  promptsPath: string
  promptsIndexPath: string
  resultsPath: string
}

type IllustrationResultPayload = {
  updatedMarkdown: string
  prompts: IllustrationPromptItem[]
  outputDir: string
  provider: IllustrationProvider
  planPath: string
  promptsPath: string
  resultsPath: string
}

type StyleSpec = {
  displayName: string
  colors: string[]
  lines: string[]
}

type CoverType = 'hero' | 'conceptual' | 'typography' | 'metaphor' | 'scene' | 'minimal'
type CoverPalette = 'warm' | 'elegant' | 'cool' | 'dark' | 'earth' | 'vivid' | 'pastel' | 'mono' | 'retro'
type CoverRendering = 'flat-vector' | 'hand-drawn' | 'painterly' | 'digital' | 'pixel' | 'chalk'
type CoverTextDensity = 'none' | 'title-only' | 'title-subtitle' | 'text-rich'
type CoverMood = 'subtle' | 'balanced' | 'bold'
type CoverFont = 'clean' | 'handwritten' | 'serif' | 'display'
type CoverProvider = 'grsai' | 'google' | 'openai' | 'dashscope'

const ILLUSTRATION_CONCURRENCY = 10
const DEFAULT_ASPECT_RATIO: IllustrationAspectRatio = '16:9'
const NPX_COMMAND = process.platform === 'win32' ? 'npx.cmd' : 'npx'
const SUPPORTED_ASPECT_RATIOS: ReadonlySet<IllustrationAspectRatio> = new Set([
  '1:1',
  '16:9',
  '9:16',
  '4:3',
  '3:4',
  '3:2',
  '2:3',
  '5:4',
  '4:5',
  '21:9',
])

const COVER_STYLE_PRESET_MAP: Record<
  Exclude<CoverStylePreset, 'auto'>,
  { palette: CoverPalette; rendering: CoverRendering }
> = {
  elegant: { palette: 'elegant', rendering: 'hand-drawn' },
  blueprint: { palette: 'cool', rendering: 'digital' },
  chalkboard: { palette: 'dark', rendering: 'chalk' },
  'dark-atmospheric': { palette: 'dark', rendering: 'digital' },
  'editorial-infographic': { palette: 'cool', rendering: 'digital' },
  'fantasy-animation': { palette: 'pastel', rendering: 'painterly' },
  'flat-doodle': { palette: 'pastel', rendering: 'flat-vector' },
  'intuition-machine': { palette: 'retro', rendering: 'digital' },
  minimal: { palette: 'mono', rendering: 'flat-vector' },
  nature: { palette: 'earth', rendering: 'hand-drawn' },
  notion: { palette: 'mono', rendering: 'digital' },
  'pixel-art': { palette: 'vivid', rendering: 'pixel' },
  playful: { palette: 'pastel', rendering: 'hand-drawn' },
  retro: { palette: 'retro', rendering: 'digital' },
  'sketch-notes': { palette: 'warm', rendering: 'hand-drawn' },
  'vector-illustration': { palette: 'retro', rendering: 'flat-vector' },
  vintage: { palette: 'retro', rendering: 'hand-drawn' },
  warm: { palette: 'warm', rendering: 'hand-drawn' },
  'warm-flat': { palette: 'warm', rendering: 'flat-vector' },
  watercolor: { palette: 'earth', rendering: 'painterly' },
}

const COVER_TYPE_SIGNAL_RULES: Array<{ type: CoverType; signals: string[] }> = [
  { type: 'hero', signals: ['launch', 'announcement', 'release', 'publish', '发布', '上线', '重磅'] },
  { type: 'conceptual', signals: ['architecture', 'framework', 'system', 'api', 'model', '架构', '系统', '方法论'] },
  { type: 'typography', signals: ['opinion', 'insight', 'quote', 'headline', '观点', '洞察', '金句'] },
  { type: 'metaphor', signals: ['philosophy', 'meaning', 'reflection', '成长', '思考', '认知'] },
  { type: 'scene', signals: ['story', 'journey', 'travel', 'experience', '故事', '旅程', '经历'] },
  { type: 'minimal', signals: ['focus', 'essential', 'simple', 'zen', '极简', '核心', '专注'] },
]

const COVER_PALETTE_SIGNAL_RULES: Array<{ palette: CoverPalette; signals: string[] }> = [
  { palette: 'warm', signals: ['story', 'lifestyle', 'emotion', '个人', '生活', '情绪'] },
  { palette: 'elegant', signals: ['business', 'professional', 'thought leadership', '商业', '专业', '高端'] },
  { palette: 'cool', signals: ['architecture', 'system', 'api', 'tech', '架构', '技术', '代码'] },
  { palette: 'dark', signals: ['cinematic', 'premium', 'dark mode', '电影感', '暗色'] },
  { palette: 'earth', signals: ['nature', 'wellness', 'travel', '自然', '疗愈', '旅行'] },
  { palette: 'vivid', signals: ['launch', 'event', 'gaming', 'promotion', '活动', '推广', '游戏'] },
  { palette: 'pastel', signals: ['creative', 'children', 'gentle', '创意', '童趣', '柔和'] },
  { palette: 'mono', signals: ['focus', 'essential', 'pure', 'simple', '专注', '纯粹', '简洁'] },
  { palette: 'retro', signals: ['history', 'vintage', 'retro', 'classic', '历史', '复古', '经典'] },
]

const COVER_RENDERING_SIGNAL_RULES: Array<{ rendering: CoverRendering; signals: string[] }> = [
  { rendering: 'flat-vector', signals: ['modern', 'icon', 'infographic', 'clean', '现代', '图标', '信息图'] },
  { rendering: 'hand-drawn', signals: ['sketch', 'casual', 'warm', '手绘', '随笔'] },
  { rendering: 'painterly', signals: ['art', 'watercolor', 'dreamy', '艺术', '水彩', '梦幻'] },
  { rendering: 'digital', signals: ['dashboard', 'saas', 'corporate', '数据', '企业', '产品'] },
  { rendering: 'pixel', signals: ['gaming', '8-bit', 'nostalgia', '像素', '怀旧'] },
  { rendering: 'chalk', signals: ['education', 'tutorial', 'classroom', '教育', '教程', '课堂'] },
]

const DEFAULT_ADVANCED_SETTINGS: IllustrationAdvancedSettings = {
  type: 'auto',
  density: 'per-section',
  style: 'auto',
}

const CHINESE_INSTRUCTION =
  'All text, labels, and annotations MUST be primarily in Simplified Chinese. Use concise Chinese keywords, keep typography clean, and avoid photorealistic elements.'

const ENGLISH_INSTRUCTION =
  'All text, labels, and annotations MUST be in English. Keep keywords concise, typography clean, and avoid photorealistic elements.'

const BASIC_STYLE_PREFIX: Record<BasicIllustrationStyle, string> = {
  sketch:
    'A clean minimalist hand-drawn style illustration on a pure white background. Black ink line art with slight hand-drawn texture. Simple geometric shapes connected by clean lines to form a logic diagram.',
  blueprint:
    'A clean, refined, minimalist editorial-style diagram inspired by architectural blueprints and premium tech journals. Pure white background with subtle light gray grid lines. Precise thin lines in dark charcoal (#333333) with accent color highlights.',
}

const TYPE_PRIMARY_STYLE: Record<ResolvedIllustrationType, CanonicalAdvancedStyle> = {
  infographic: 'vector-illustration',
  scene: 'warm',
  flowchart: 'vector-illustration',
  comparison: 'vector-illustration',
  framework: 'blueprint',
  timeline: 'elegant',
}

const STYLE_LIBRARY: Record<CanonicalAdvancedStyle, StyleSpec> = {
  'vector-illustration': {
    displayName: 'vector-illustration',
    colors: [
      'Primary: coral #E07A5F',
      'Secondary: mint #81B29A',
      'Accent: mustard #F2CC8F',
      'Background: cream #F5F0E6',
    ],
    lines: [
      'Flat vector illustration with bold geometric shapes and clear black outlines.',
      'Generous white space, balanced layout, and highly readable labels.',
      'Modern knowledge-article aesthetic, clean icons, no clutter.',
    ],
  },
  notion: {
    displayName: 'notion',
    colors: [
      'Primary: charcoal #27272A',
      'Secondary: soft gray #E7E5E4',
      'Accent: muted blue #93C5FD',
      'Background: warm white #FAFAF9',
    ],
    lines: [
      'Minimal, approachable SaaS-style diagram with gentle hand-drawn softness.',
      'Rounded shapes, restrained decoration, and plenty of breathing room.',
      'Readable labels, calm composition, soft productivity-tool vibe.',
    ],
  },
  sketch: {
    displayName: 'sketch',
    colors: [
      'Primary: black ink #111827',
      'Secondary: graphite #6B7280',
      'Accent: pale blue #BFDBFE',
      'Background: paper white #FFFFFF',
    ],
    lines: [
      'Notebook-style pencil or ink sketch with simple strokes and light texture.',
      'Loose but organized composition, diagram-first, not photorealistic.',
      'Keep labels minimal and prioritize idea clarity over polish.',
    ],
  },
  warm: {
    displayName: 'warm',
    colors: [
      'Primary: terracotta #D97757',
      'Secondary: warm beige #F5E9DA',
      'Accent: olive #94A37D',
      'Background: soft cream #FFF8F1',
    ],
    lines: [
      'Friendly editorial illustration with warm palette and soft transitions.',
      'Inviting, human-centered visual tone while keeping information structure clear.',
      'Use gentle shapes and subtle depth, not realistic photography.',
    ],
  },
  minimal: {
    displayName: 'minimal',
    colors: [
      'Primary: graphite #1F2937',
      'Secondary: light stone #E5E7EB',
      'Accent: calm blue #60A5FA',
      'Background: white #FFFFFF',
    ],
    lines: [
      'Ultra-clean minimal diagram with sparse elements and clear hierarchy.',
      'Wide margins, restrained palette, and centered major focal elements.',
      'Prefer symbolic forms and a quiet editorial feel.',
    ],
  },
  blueprint: {
    displayName: 'blueprint',
    colors: [
      'Primary: blueprint blue #2F6DF6',
      'Secondary: soft slate #EAF1FF',
      'Accent: warm coral #F08B2C',
      'Background: pure white #FFFFFF',
    ],
    lines: [
      'Technical schematic style with precise linework, grid logic, and crisp zones.',
      'Elegant engineering aesthetic, strong structure, minimal decorative noise.',
      'Large readable labels, premium editorial blueprint look.',
    ],
  },
  watercolor: {
    displayName: 'watercolor',
    colors: [
      'Primary: soft indigo #7186D3',
      'Secondary: blush #F1C6C0',
      'Accent: sage #8FB6A0',
      'Background: warm paper #FFFDF7',
    ],
    lines: [
      'Painterly watercolor texture with soft edges and airy spacing.',
      'Keep information blocks clean even when edges feel organic.',
      'Gentle artistic mood, no busy textures or realism.',
    ],
  },
  elegant: {
    displayName: 'elegant',
    colors: [
      'Primary: bronze #9A6A2A',
      'Secondary: ivory #F8F3EA',
      'Accent: deep navy #2B3A55',
      'Background: white #FFFFFF',
    ],
    lines: [
      'Refined business-editorial design with sophisticated spacing and typography.',
      'Use clean dividers, balanced rhythm, and subtle premium accents.',
      'Ideal for strategy, timeline, and thought-leadership visuals.',
    ],
  },
  editorial: {
    displayName: 'editorial',
    colors: [
      'Primary: cobalt #2563EB',
      'Secondary: slate #CBD5E1',
      'Accent: signal red #EF4444',
      'Background: white #FFFFFF',
    ],
    lines: [
      'Magazine-style infographic with strong hierarchy and annotated callouts.',
      'Sharp blocks, clear labels, and a data-journalism presentation style.',
      'Emphasize readability, contrast, and structured information flow.',
    ],
  },
  scientific: {
    displayName: 'scientific',
    colors: [
      'Primary: teal #0F766E',
      'Secondary: blue gray #CBD5E1',
      'Accent: amber #F59E0B',
      'Background: white #FFFFFF',
    ],
    lines: [
      'Precise academic diagram with rigorous labeling and tidy spacing.',
      'Use measured, technical composition and clean educational annotations.',
      'Prioritize exact relationships and clarity over decoration.',
    ],
  },
}

const KEYWORD_STOPWORDS = new Set([
  '我们',
  '可以',
  '进行',
  '这个',
  '那个',
  '一个',
  '一种',
  '以及',
  '通过',
  '然后',
  '已经',
  '因为',
  '所以',
  '内容',
  '文章',
  '部分',
  '问题',
  '方法',
  '系统',
  '用户',
  '工具',
  '进行中',
  'the',
  'and',
  'with',
  'from',
  'that',
  'this',
  'your',
  'into',
  'about',
  'article',
  'section',
])

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function sanitizeName(input: string) {
  return input
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
}

const COVER_TITLE_SUFFIX_PATTERN = /(?:[\s\-_:：|·，,]+)?(?:封面|cover)\s*$/i

function sanitizeCoverTitle(input: string) {
  let cleaned = sanitizeName(input || '')

  while (cleaned && COVER_TITLE_SUFFIX_PATTERN.test(cleaned)) {
    cleaned = cleaned.replace(COVER_TITLE_SUFFIX_PATTERN, '').trim()
  }

  return cleaned
}

function createSlug(input: string) {
  const cleaned = sanitizeName(input).replace(/[^\u4e00-\u9fffA-Za-z0-9 -]/g, '')
  return cleaned.replace(/\s+/g, '-').slice(0, 48) || 'article'
}

function stripFrontmatter(markdown: string) {
  return markdown.replace(/^---[\s\S]*?---\s*/m, '')
}

function extractH1Title(markdown: string) {
  const match = stripFrontmatter(markdown).match(/^#\s+(.+)$/m)
  return match ? sanitizeName(match[1]) : '未命名文章'
}

function truncateText(input: string, length: number) {
  const normalized = input.replace(/\s+/g, ' ').trim()
  if (normalized.length <= length) return normalized
  return `${normalized.slice(0, length).trim()}...`
}

function extractKeywords(text: string, limit = 6) {
  const words = text.match(/[A-Za-z][A-Za-z0-9-]{1,20}|[\u4e00-\u9fff]{2,12}|[0-9]+(?:\.[0-9]+)?%?/g) || []
  const unique: string[] = []

  for (const rawWord of words) {
    const word = rawWord.trim()
    if (!word) continue
    if (KEYWORD_STOPWORDS.has(word.toLowerCase())) continue
    if (unique.includes(word)) continue
    unique.push(word)
    if (unique.length >= limit) break
  }

  return unique
}

function extractSummaryLines(text: string, limit = 4) {
  return text
    .split(/\n+/)
    .map((line) => line.replace(/^[-*]\s*/, '').trim())
    .filter(Boolean)
    .slice(0, limit)
}

function toSectionBody(lines: string[]) {
  return lines
    .join('\n')
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`\n]+`/g, '')
    .replace(/\[[^\]]+\]\(([^)]+)\)/g, '$1')
    .trim()
}

function splitSections(markdown: string, mode: IllustrationSectionMode) {
  const text = stripFrontmatter(markdown)
  const lines = text.split(/\r?\n/)
  const sections: ParsedSection[] = []
  let current: { title: string; level: '##' | '###'; lines: string[]; index: number } | null = null
  let sectionIndex = 0

  for (const line of lines) {
    const heading = line.match(/^(##|###)\s+(.+)$/) as RegExpMatchArray | null
    if (heading) {
      if (current) {
        const body = toSectionBody(current.lines)
        if (body) {
          sections.push({
            index: current.index,
            title: sanitizeName(current.title),
            level: current.level,
            body,
          })
        }
      }

      sectionIndex += 1
      current = {
        title: heading[2].trim(),
        level: heading[1] as '##' | '###',
        lines: [],
        index: sectionIndex,
      }
      continue
    }

    if (current) {
      current.lines.push(line)
    }
  }

  if (current) {
    const body = toSectionBody(current.lines)
    if (body) {
      sections.push({
        index: current.index,
        title: sanitizeName(current.title),
        level: current.level,
        body,
      })
    }
  }

  return mode === 'h2-only' ? sections.filter((section) => section.level === '##') : sections
}

function inferBasicDiagramType(title: string, body: string) {
  const source = `${title} ${body}`
  if (/(步骤|流程|阶段|执行|顺序|过程|workflow|process|step)/i.test(source)) return 'flowchart'
  if (/(框架|架构|模块|系统|结构|模型|framework|architecture)/i.test(source)) return 'framework'
  if (/(对比|比较|区别|优劣|vs|versus|compare)/i.test(source)) return 'comparison'
  if (/(时间|历史|演化|阶段变化|timeline|history|evolution)/i.test(source)) return 'timeline'
  return 'infographic'
}

function inferAdvancedType(source: string): ResolvedIllustrationType {
  if (/(时间|历史|历程|演化|里程碑|timeline|history|evolution)/i.test(source)) return 'timeline'
  if (/(对比|比较|区别|优劣|方案A|方案B|vs|versus|compare|before|after|pros|cons)/i.test(source)) return 'comparison'
  if (/(步骤|流程|阶段|顺序|怎么做|如何做|工作流|workflow|process|step|how[- ]to|guide)/i.test(source)) return 'flowchart'
  if (/(框架|架构|模型|原则|系统|结构|framework|architecture|model|principle)/i.test(source)) return 'framework'
  if (/(故事|经历|感受|旅程|人物|scene|journey|emotion|experience)/i.test(source)) return 'scene'
  return 'infographic'
}

function resolveDensityLimit(
  density: IllustrationDensity,
  sectionCount: number,
  maxImages: number | null
) {
  const densityCap =
    density === 'minimal'
      ? 2
      : density === 'balanced'
        ? 5
        : density === 'rich'
          ? 8
          : sectionCount

  if (density === 'per-section') {
    return Math.min(sectionCount, maxImages ?? sectionCount)
  }

  return Math.min(sectionCount, maxImages ?? densityCap, densityCap)
}

function sampleEvenly<T>(items: T[], count: number) {
  if (count >= items.length) return items
  if (count <= 0) return []

  const picked: T[] = []
  const usedIndexes = new Set<number>()

  for (let index = 0; index < count; index += 1) {
    const target = count === 1 ? 0 : Math.round((index * (items.length - 1)) / (count - 1))
    if (usedIndexes.has(target)) continue
    usedIndexes.add(target)
    picked.push(items[target])
  }

  if (picked.length === count) return picked

  for (let index = 0; index < items.length; index += 1) {
    if (usedIndexes.has(index)) continue
    picked.push(items[index])
    if (picked.length === count) break
  }

  return picked
}

function pickSectionsByDensity(
  sections: ParsedSection[],
  density: IllustrationDensity,
  maxImages: number | null
) {
  const limit = resolveDensityLimit(density, sections.length, maxImages)
  if (limit >= sections.length) return sections

  const h2Sections = sections.filter((section) => section.level === '##')
  if (density === 'per-section' || density === 'rich') {
    return sections.slice(0, limit)
  }

  const selectedH2 = sampleEvenly(h2Sections, Math.min(limit, h2Sections.length))
  if (selectedH2.length === limit) {
    return sections.filter((section) => selectedH2.some((picked) => picked.index === section.index))
  }

  const remaining = limit - selectedH2.length
  const unusedSections = sections.filter((section) => !selectedH2.some((picked) => picked.index === section.index))
  const selectedRemaining = sampleEvenly(unusedSections, remaining)
  const selectedIndexes = new Set([...selectedH2, ...selectedRemaining].map((section) => section.index))
  return sections.filter((section) => selectedIndexes.has(section.index))
}

function stripYamlValue(value: string) {
  return value.trim().replace(/^['"]|['"]$/g, '')
}

async function loadBaoyuPreferences(): Promise<BaoyuPreferences> {
  const paths = getSkillPaths()
  const preferencePath = join(paths.workspaceSkillsRoot, '..', '.baoyu-skills', 'baoyu-article-illustrator', 'EXTEND.md')
  const defaults: BaoyuPreferences = {
    language: 'zh',
    watermark: {
      enabled: false,
      content: '',
      position: 'bottom-right',
      opacity: 0.7,
    },
    preferredStyleName: '',
    preferredStyleDescription: '',
  }

  if (!existsSync(preferencePath)) {
    return defaults
  }

  try {
    const raw = await readFile(preferencePath, 'utf-8')
    const content = raw.match(/^---\s*([\s\S]*?)\s*---/m)?.[1] || raw
    let currentSection = ''

    for (const line of content.split(/\r?\n/)) {
      if (!line.trim()) continue

      if (!line.startsWith('  ')) {
        const match = line.match(/^([A-Za-z_]+):\s*(.*)$/)
        if (!match) continue

        const [, key, rawValue] = match
        currentSection = rawValue.trim() ? '' : key

        if (key === 'language' && rawValue.trim()) {
          defaults.language = stripYamlValue(rawValue) === 'en' ? 'en' : 'zh'
        }

        continue
      }

      const nestedMatch = line.match(/^\s{2}([A-Za-z_]+):\s*(.*)$/)
      if (!nestedMatch) continue

      const [, key, rawValue] = nestedMatch
      const value = stripYamlValue(rawValue)

      if (currentSection === 'watermark') {
        if (key === 'enabled') defaults.watermark.enabled = value === 'true'
        if (key === 'content') defaults.watermark.content = value === 'null' ? '' : value
        if (key === 'position') defaults.watermark.position = value || defaults.watermark.position
        if (key === 'opacity') defaults.watermark.opacity = Number(value) || defaults.watermark.opacity
      }

      if (currentSection === 'preferred_style') {
        if (key === 'name') defaults.preferredStyleName = value === 'null' ? '' : value
        if (key === 'description') defaults.preferredStyleDescription = value === 'null' ? '' : value
      }
    }
  } catch {
    return defaults
  }

  return defaults
}

function resolveLanguageInstruction(preferences: BaoyuPreferences) {
  return preferences.language === 'en' ? ENGLISH_INSTRUCTION : CHINESE_INSTRUCTION
}

function normalizeAdvancedStyle(style: string): CanonicalAdvancedStyle | null {
  if (style === 'vector' || style === 'vector-illustration') return 'vector-illustration'
  if (style === 'minimal-flat' || style === 'notion') return 'notion'
  if (style === 'sci-fi' || style === 'blueprint') return 'blueprint'
  if (style === 'hand-drawn' || style === 'sketch') return 'sketch'
  if (style === 'scene' || style === 'warm') return 'warm'
  if (style === 'minimal') return 'minimal'
  if (style === 'watercolor') return 'watercolor'
  if (style === 'elegant') return 'elegant'
  if (style === 'editorial') return 'editorial'
  if (style === 'scientific') return 'scientific'
  return null
}

function resolveAdvancedStyle(
  style: AdvancedIllustrationStyle,
  resolvedType: ResolvedIllustrationType,
  preferences: BaoyuPreferences
): CanonicalAdvancedStyle {
  if (style !== 'auto') {
    return normalizeAdvancedStyle(style) || TYPE_PRIMARY_STYLE[resolvedType]
  }

  const preferredStyle = normalizeAdvancedStyle(preferences.preferredStyleName)
  return preferredStyle || TYPE_PRIMARY_STYLE[resolvedType]
}

function formatLabels(labels: string[]) {
  if (!labels.length) return '- Use actual article terminology and concise keywords'
  return labels.map((label) => `- ${label}`).join('\n')
}

function formatColors(styleSpec: StyleSpec) {
  return styleSpec.colors.map((color) => `- ${color}`).join('\n')
}

function formatStyleLines(styleSpec: StyleSpec, languageInstruction: string, watermarkLine: string) {
  return [...styleSpec.lines, languageInstruction, watermarkLine].filter(Boolean).map((line) => `- ${line}`).join('\n')
}

function buildBasicPromptBody(
  title: string,
  body: string,
  style: BasicIllustrationStyle,
  languageInstruction: string,
  aspectRatio: IllustrationAspectRatio
) {
  const summary = truncateText(body, 220)
  const diagramType = inferBasicDiagramType(title, body)
  const labels = extractKeywords(`${title} ${body}`, 4)

  return {
    diagramType,
    prompt:
      `${BASIC_STYLE_PREFIX[style]} ` +
      `Create a ${diagramType} for the section "${title}". ` +
      `The image should explain: ${summary}. ` +
      `Use 1-4 concise labels such as ${labels.length ? labels.map((word) => `"${word}"`).join(', ') : `"${title}"`}. ` +
      `Keep the composition structured, centered when appropriate, and suitable for a long-form article illustration. ` +
      `${languageInstruction} Aspect ratio ${aspectRatio}.`,
  }
}

function buildWatermarkLine(preferences: BaoyuPreferences) {
  if (!preferences.watermark.enabled || !preferences.watermark.content.trim()) return ''
  return `Include a subtle watermark "${preferences.watermark.content.trim()}" at ${preferences.watermark.position} with approximately ${Math.round(
    preferences.watermark.opacity * 100
  )}% visibility.`
}

function buildAdvancedPromptBody(payload: {
  title: string
  body: string
  type: ResolvedIllustrationType
  style: CanonicalAdvancedStyle
  languageInstruction: string
  watermarkLine: string
  aspectRatio: IllustrationAspectRatio
}) {
  const { title, body, type, style, languageInstruction, watermarkLine, aspectRatio } = payload
  const styleSpec = STYLE_LIBRARY[style]
  const summary = truncateText(body, 260)
  const labels = extractKeywords(`${title} ${body}`, 6)
  const points = extractSummaryLines(body, 4)

  const commonTail = [
    '',
    'LABELS:',
    formatLabels(labels),
    '',
    'COLORS:',
    formatColors(styleSpec),
    '',
    'STYLE:',
    formatStyleLines(styleSpec, languageInstruction, watermarkLine),
    '',
    `ASPECT: ${aspectRatio}`,
  ]

  if (type === 'flowchart') {
    const steps = points.length ? points : [summary]
    return [
      `${title} - Process Flow`,
      '',
      'Layout: left-to-right process flow with 3-5 connected steps',
      '',
      'STEPS:',
      ...steps.map((step, index) => `${index + 1}. ${truncateText(step, 72)}`),
      '',
      'CONNECTIONS: use clear arrows, decision cues only when needed, and one visible final outcome',
      ...commonTail,
    ].join('\n')
  }

  if (type === 'comparison') {
    const left = truncateText(points[0] || summary, 72)
    const right = truncateText(points[1] || points[0] || summary, 72)
    return [
      `${title} - Comparison View`,
      '',
      `LEFT SIDE - Option A:\n- ${left}`,
      '',
      `RIGHT SIDE - Option B:\n- ${right}`,
      '',
      'DIVIDER: clear split layout with immediate visual contrast',
      ...commonTail,
    ].join('\n')
  }

  if (type === 'framework') {
    return [
      `${title} - Conceptual Framework`,
      '',
      'STRUCTURE: layered framework with one central concept and 3-4 supporting modules',
      '',
      'NODES:',
      ...extractKeywords(`${title} ${body}`, 5).map((keyword) => `- ${keyword} - one key concept from the article`),
      '',
      `RELATIONSHIPS: show how the central idea explains or organizes this section: ${summary}`,
      ...commonTail,
    ].join('\n')
  }

  if (type === 'timeline') {
    return [
      `${title} - Chronological View`,
      '',
      'DIRECTION: horizontal timeline with 3-5 milestones',
      '',
      'EVENTS:',
      ...extractSummaryLines(body, 5).map((event, index) => `- Stage ${index + 1}: ${truncateText(event, 72)}`),
      '',
      'MARKERS: use clean milestone markers and clear progression cues',
      ...commonTail,
    ].join('\n')
  }

  if (type === 'scene') {
    return [
      `${title} - Atmospheric Scene`,
      '',
      `FOCAL POINT: visualize the underlying concept of this section, not a literal metaphor: ${summary}`,
      'ATMOSPHERE: warm, calm, article-friendly scene with strong information focus',
      'MOOD: thoughtful, explanatory, approachable',
      'COLOR TEMPERATURE: match the selected style palette',
      ...commonTail,
    ].join('\n')
  }

  return [
    `${title} - Data Visualization`,
    '',
    'Layout: grid-based infographic with 3 clear zones',
    '',
    'ZONES:',
    `- Zone 1: main heading and concise summary of the section`,
    `- Zone 2: visual explanation of core idea: ${summary}`,
    `- Zone 3: supporting labels, metrics, or takeaways`,
    ...commonTail,
  ].join('\n')
}

function buildPromptFileContent(frontmatter: Record<string, string | number | boolean>, body: string) {
  const lines = ['---']
  for (const [key, value] of Object.entries(frontmatter)) {
    lines.push(`${key}: ${value}`)
  }
  lines.push('---', body)
  return lines.join('\n')
}

function buildOutlineMarkdown(payload: {
  mode: IllustrationMode
  style: string
  type: string
  density: IllustrationDensity
  imageCount: number
  prompts: IllustrationPromptItem[]
}) {
  const { mode, style, type, density, imageCount, prompts } = payload
  const lines = [
    '---',
    `mode: ${mode}`,
    `type: ${type}`,
    `density: ${density}`,
    `style: ${style}`,
    `image_count: ${imageCount}`,
    '---',
    '',
  ]

  for (const prompt of prompts) {
    lines.push(
      `## Illustration ${prompt.index}`,
      `**Position**: ${prompt.title}`,
      `**Purpose**: Clarify the core concept in this section`,
      `**Visual Content**: ${truncateText(prompt.prompt, 180)}`,
      `**Type Application**: ${prompt.type || prompt.diagramType}`,
      `**Filename**: ${prompt.filename}`,
      ''
    )
  }

  return lines.join('\n')
}

function buildPlanMarkdown(payload: {
  articleTitle: string
  mode: IllustrationMode
  style: string
  type: string
  density: IllustrationDensity
  provider: IllustrationProvider | 'auto'
  outputDir: string
  prompts: IllustrationPromptItem[]
}) {
  const { articleTitle, mode, style, type, density, provider, outputDir, prompts } = payload
  return [
    `# ${articleTitle} 配图方案`,
    '',
    `- 模式：${mode === 'advanced' ? '高级模式' : '基础模式'}`,
    `- 类型：${type}`,
    `- 风格：${style}`,
    `- 密度：${density}`,
    `- Provider：${provider}`,
    `- 并发：${ILLUSTRATION_CONCURRENCY}`,
    `- 输出目录：\`${outputDir}\``,
    '',
    '## 本次配图',
    ...prompts.map((prompt) => `${prompt.index}. ${prompt.title} -> ${prompt.filename}`),
    '',
  ].join('\n')
}

function insertImagesIntoMarkdown(markdown: string, items: IllustrationGenerationResult[]) {
  const lines = markdown.split(/\r?\n/)
  const output: string[] = []
  const itemByTitle = new Map(items.filter((item) => item.ok).map((item) => [item.title, item]))

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    output.push(line)

    const heading = line.match(/^(##|###)\s+(.+)$/)
    if (!heading) continue

    const title = sanitizeName(heading[2].trim())
    const item = itemByTitle.get(title)
    if (!item?.markdownImagePath) continue

    const upcoming = lines.slice(index + 1, index + 6).join('\n')
    if (upcoming.includes(item.markdownImagePath)) continue

    output.push('', `![](${item.markdownImagePath})`, '')
  }

  return output.join('\n')
}

function sortResults(items: IllustrationGenerationResult[]) {
  return [...items].sort((left, right) => left.index - right.index)
}

function createGenerationResultFromPrompt(promptItem: IllustrationPromptItem, ok: boolean, bytes: number): IllustrationGenerationResult {
  return {
    index: promptItem.index,
    title: promptItem.title,
    file: promptItem.outputPath,
    ok,
    bytes,
    markdownImagePath: promptItem.markdownImagePath,
  }
}

async function readStoredResults(resultsPath: string) {
  if (!existsSync(resultsPath)) return [] as IllustrationGenerationResult[]

  try {
    const raw = await readFile(resultsPath, 'utf-8')
    const parsed = JSON.parse(raw) as IllustrationGenerationResult[]
    return sortResults(parsed)
  } catch {
    return [] as IllustrationGenerationResult[]
  }
}

async function writeStoredResults(resultsPath: string, items: IllustrationGenerationResult[]) {
  await writeFile(resultsPath, JSON.stringify(sortResults(items), null, 2), 'utf-8')
}

async function chooseProvider(preferred?: 'auto' | Exclude<IllustrationProvider, 'none'>) {
  const paths = getSkillPaths()
  const localEnv = await readMergedEnvFiles([
    join(paths.workspaceSkillsRoot, '..', '.env.local'),
    join(paths.illustrationDir, '.env'),
  ])

  const grsaiKey = process.env.GRSAI_API_KEY || localEnv.GRSAI_API_KEY || ''
  const geminiKey = process.env.GEMINI_API_KEY || localEnv.GEMINI_API_KEY || ''

  if (preferred === 'grsai' && grsaiKey) return { provider: 'grsai' as const, apiKey: grsaiKey }
  if (preferred === 'gemini' && geminiKey) return { provider: 'gemini' as const, apiKey: geminiKey }
  if (grsaiKey) return { provider: 'grsai' as const, apiKey: grsaiKey }
  if (geminiKey) return { provider: 'gemini' as const, apiKey: geminiKey }
  return null
}

async function resolveImageCommandEnv() {
  const paths = getSkillPaths()
  const merged = await readMergedEnvFiles([
    join(homedir(), '.baoyu-skills', '.env'),
    join(paths.workspaceSkillsRoot, '..', '.env.local'),
    paths.imageEnvPath,
    join(paths.imageGenDir, '.env'),
    join(paths.coverSkillDir, '.env'),
  ])

  const keys = [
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
  ] as const

  const env: Record<string, string> = {}
  for (const key of keys) {
    const value = process.env[key] || merged[key] || ''
    if (value.trim()) {
      env[key] = value
    }
  }

  return env
}

function normalizeAspectRatio(value?: string | null): IllustrationAspectRatio {
  if (!value) return DEFAULT_ASPECT_RATIO
  return SUPPORTED_ASPECT_RATIOS.has(value as IllustrationAspectRatio)
    ? (value as IllustrationAspectRatio)
    : DEFAULT_ASPECT_RATIO
}

function normalizePayload(payload: {
  markdown: string
  title?: string
  target?: IllustrationTaskTarget
  coverStylePreset?: CoverStylePreset
  mode?: IllustrationMode
  style?: BasicIllustrationStyle
  provider?: 'auto' | Exclude<IllustrationProvider, 'none'>
  sectionMode?: IllustrationSectionMode
  aspectRatio?: IllustrationAspectRatio
  maxImages?: number | null
  advanced?: IllustrationAdvancedSettings
}): NormalizedIllustrationPayload {
  return {
    markdown: payload.markdown,
    title: payload.title,
    target: payload.target ?? 'article',
    coverStylePreset: payload.coverStylePreset ?? 'auto',
    mode: payload.mode ?? 'basic',
    style: payload.style ?? 'blueprint',
    provider: payload.provider ?? 'auto',
    sectionMode: payload.sectionMode ?? 'h2-h3',
    aspectRatio: normalizeAspectRatio(payload.aspectRatio),
    maxImages:
      typeof payload.maxImages === 'number' && Number.isFinite(payload.maxImages) && payload.maxImages > 0
        ? Math.min(payload.maxImages, 200)
        : null,
    advanced: {
      ...DEFAULT_ADVANCED_SETTINGS,
      ...payload.advanced,
    },
  }
}

function normalizeCoverSearchText(raw: string) {
  return raw.toLowerCase()
}

function pickBySignals<T extends string>(
  text: string,
  rules: Array<{ value: T; signals: string[] }>,
  fallback: T
): T {
  for (const rule of rules) {
    if (rule.signals.some((signal) => text.includes(signal))) {
      return rule.value
    }
  }
  return fallback
}

function mapAdvancedTypeToCoverType(type: AdvancedIllustrationType): CoverType {
  if (type === 'scene') return 'scene'
  if (type === 'timeline') return 'typography'
  if (type === 'mixed') return 'conceptual'
  if (type === 'auto') return 'conceptual'
  return 'conceptual'
}

function mapAdvancedStyleToCoverPalette(style: AdvancedIllustrationStyle): CoverPalette | null {
  if (style === 'warm' || style === 'scene') return 'warm'
  if (style === 'blueprint' || style === 'sci-fi' || style === 'scientific') return 'cool'
  if (style === 'notion' || style === 'minimal' || style === 'minimal-flat') return 'mono'
  if (style === 'watercolor') return 'earth'
  if (style === 'elegant' || style === 'editorial') return 'elegant'
  if (style === 'vector' || style === 'vector-illustration') return 'retro'
  if (style === 'hand-drawn') return 'warm'
  return null
}

function mapAdvancedStyleToCoverRendering(style: AdvancedIllustrationStyle): CoverRendering | null {
  if (style === 'blueprint' || style === 'sci-fi' || style === 'scientific' || style === 'editorial' || style === 'notion') {
    return 'digital'
  }
  if (style === 'hand-drawn' || style === 'warm' || style === 'scene') return 'hand-drawn'
  if (style === 'watercolor') return 'painterly'
  if (style === 'vector' || style === 'vector-illustration' || style === 'minimal' || style === 'minimal-flat') {
    return 'flat-vector'
  }
  if (style === 'elegant') return 'digital'
  return null
}

function applyCoverStylePreset(
  base: {
    type: CoverType
    palette: CoverPalette
    rendering: CoverRendering
    textDensity: CoverTextDensity
    mood: CoverMood
    font: CoverFont
  },
  preset: CoverStylePreset
) {
  if (preset === 'auto') return base
  const mapped = COVER_STYLE_PRESET_MAP[preset]
  if (!mapped) return base
  return {
    ...base,
    palette: mapped.palette,
    rendering: mapped.rendering,
  }
}

function inferCoverSettings(payload: NormalizedIllustrationPayload, title: string, content: string) {
  const text = normalizeCoverSearchText(`${title}\n${content}`)

  const inferredType = pickBySignals(
    text,
    COVER_TYPE_SIGNAL_RULES.map((rule) => ({ value: rule.type, signals: rule.signals })),
    'conceptual'
  )
  const inferredPalette = pickBySignals(
    text,
    COVER_PALETTE_SIGNAL_RULES.map((rule) => ({ value: rule.palette, signals: rule.signals })),
    'cool'
  )
  const inferredRendering = pickBySignals(
    text,
    COVER_RENDERING_SIGNAL_RULES.map((rule) => ({ value: rule.rendering, signals: rule.signals })),
    'flat-vector'
  )
  const inferredMood: CoverMood = text.includes('launch') || text.includes('发布') || text.includes('活动') ? 'bold' : 'balanced'
  const inferredFont: CoverFont = text.includes('story') || text.includes('个人') ? 'handwritten' : 'clean'
  const textDensity: CoverTextDensity = 'title-only'

  if (payload.mode === 'basic') {
    if (payload.style === 'blueprint') {
      return applyCoverStylePreset({
        type: 'conceptual' as CoverType,
        palette: 'cool' as CoverPalette,
        rendering: 'digital' as CoverRendering,
        textDensity,
        mood: inferredMood,
        font: inferredFont,
      }, payload.coverStylePreset)
    }

    return applyCoverStylePreset({
      type: 'metaphor' as CoverType,
      palette: 'warm' as CoverPalette,
      rendering: 'hand-drawn' as CoverRendering,
      textDensity,
      mood: inferredMood,
      font: inferredFont,
    }, payload.coverStylePreset)
  }

  const mappedType = mapAdvancedTypeToCoverType(payload.advanced.type)
  const mappedPalette = mapAdvancedStyleToCoverPalette(payload.advanced.style)
  const mappedRendering = mapAdvancedStyleToCoverRendering(payload.advanced.style)

  return applyCoverStylePreset({
    type: payload.advanced.type === 'auto' ? inferredType : mappedType,
    palette: mappedPalette || inferredPalette,
    rendering: mappedRendering || inferredRendering,
    textDensity,
    mood: inferredMood,
    font: inferredFont,
  }, payload.coverStylePreset)
}

function buildCoverPrompt(payload: {
  basePrompt: string
  title: string
  content: string
  type: CoverType
  palette: CoverPalette
  rendering: CoverRendering
  textDensity: CoverTextDensity
  mood: CoverMood
  font: CoverFont
  aspectRatio: IllustrationAspectRatio
}) {
  const cleanedTitle = sanitizeCoverTitle(payload.title) || '未命名文章'
  const lines = [
    payload.basePrompt.trim(),
    '',
    '---',
    '',
    'COVER SETTINGS:',
    `- Type: ${payload.type}`,
    `- Palette: ${payload.palette}`,
    `- Rendering: ${payload.rendering}`,
    `- Text: ${payload.textDensity}`,
    `- Mood: ${payload.mood}`,
    `- Font: ${payload.font}`,
    `- Aspect ratio: ${payload.aspectRatio}`,
    '',
    'TITLE (must use exact title):',
    cleanedTitle,
    '',
    'CONTENT SUMMARY:',
    payload.content,
    '',
    'EXECUTION RULES:',
    '- Keep strong visual hierarchy and clean whitespace.',
    '- Main element centered or slightly left.',
    '- Avoid photorealistic humans.',
  ]

  return lines.join('\n')
}

function mapCoverProviderToIllustrationProvider(provider: string | undefined): IllustrationProvider {
  if (provider === 'grsai') return 'grsai'
  if (provider === 'google') return 'gemini'
  return 'none'
}

async function runCoverSkillTask(payload: NormalizedIllustrationPayload): Promise<OperationResult<IllustrationResultPayload>> {
  const paths = getSkillPaths()
  const imageEnv = await resolveImageCommandEnv()
  const rawTitle = payload.title?.trim() || ''
  const h1Match = stripFrontmatter(payload.markdown).match(/^#\s+(.+)$/m)
  const h1Title = h1Match ? h1Match[1].trim() : ''
  const title = sanitizeCoverTitle(rawTitle) || sanitizeCoverTitle(h1Title) || '未命名文章'
  const content = truncateText(payload.markdown.replace(/\s+/g, ' ').trim(), 900)
  const settings = inferCoverSettings(payload, title, content)
  const now = new Date()
  const stamp = `${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`
  const outputDir = join(paths.coverOutputRoot, `${stamp}-${createSlug(title)}`)
  const promptsDir = join(outputDir, 'prompts')
  const promptPath = join(promptsDir, 'cover.md')
  const imagePath = join(outputDir, 'cover.png')
  const resultsPath = join(outputDir, 'generation-results.json')

  if (!existsSync(paths.coverSkillDir)) {
    return {
      success: false,
      message: `未找到 baoyu-cover-image 目录：${paths.coverSkillDir}`,
    }
  }

  if (!existsSync(paths.imageGenScriptPath)) {
    return {
      success: false,
      message: `未找到 baoyu-image-gen 脚本：${paths.imageGenScriptPath}`,
    }
  }

  await mkdir(promptsDir, { recursive: true })
  const basePrompt = existsSync(paths.coverBasePromptPath)
    ? await readFile(paths.coverBasePromptPath, 'utf-8')
    : 'Create an article cover image with strong hierarchy and ample whitespace.'

  const prompt = buildCoverPrompt({
    basePrompt,
    title,
    content,
    type: settings.type,
    palette: settings.palette,
    rendering: settings.rendering,
    textDensity: settings.textDensity,
    mood: settings.mood,
    font: settings.font,
    aspectRatio: payload.aspectRatio,
  })

  await writeFile(promptPath, prompt, 'utf-8')

  const args = [
    '-y',
    'bun',
    paths.imageGenScriptPath,
    '--',
    '--promptfiles',
    promptPath,
    '--image',
    imagePath,
    '--ar',
    payload.aspectRatio,
    '--json',
  ]

  if (payload.provider === 'grsai') {
    args.push('--provider', 'grsai')
  } else if (payload.provider === 'gemini') {
    args.push('--provider', 'google')
  }

  updateTaskStatus({
    total: 1,
    completed: 0,
    currentTitle: '封面图',
    message: '正在按 baoyu-cover-image 工作流生成封面图...',
  })

  pushLog('illustration', `[cover] workflow cwd=${paths.coverSkillDir}`)
  pushLog('illustration', `[cover] outputDir=${outputDir}`)
  pushLog('illustration', `[cover] title raw=${JSON.stringify(rawTitle || h1Title || '')}`)
  pushLog('illustration', `[cover] title sanitized=${JSON.stringify(title)}`)
  pushLog(
    'illustration',
    `[cover] key visibility: google=${Boolean(imageEnv.GOOGLE_API_KEY || imageEnv.GEMINI_API_KEY)} openai=${Boolean(
      imageEnv.OPENAI_API_KEY
    )} dashscope=${Boolean(imageEnv.DASHSCOPE_API_KEY)} grsai=${Boolean(imageEnv.GRSAI_API_KEY)}`
  )

  const result = await runCommand(NPX_COMMAND, args, {
    cwd: paths.coverSkillDir,
    env: imageEnv,
    shell: process.platform === 'win32',
  })

  const parsed = extractJsonObject(`${result.stdout}\n${result.stderr}`) as
    | {
        savedImage?: string
        provider?: CoverProvider
        model?: string
      }
    | null

  const savedImage = parsed?.savedImage?.trim() || ''
  const candidatePaths = [
    savedImage,
    savedImage ? resolve(paths.coverSkillDir, savedImage) : '',
    savedImage ? resolve(outputDir, savedImage) : '',
    imagePath,
  ].filter(Boolean)

  const finalImagePath = candidatePaths.find((item) => existsSync(item)) || imagePath
  const ok = result.exitCode === 0 && existsSync(finalImagePath)
  const markdownImagePath = pathToFileURL(finalImagePath).href

  const generationItem: IllustrationGenerationResult = {
    index: 1,
    title: '封面图',
    file: finalImagePath,
    ok,
    bytes: ok ? (await stat(finalImagePath)).size : 0,
    markdownImagePath,
  }
  await writeStoredResults(resultsPath, [generationItem])

  if (!ok) {
    updateTaskStatus({
      completed: 1,
      successCount: 0,
      failureCount: 1,
      failedTitles: ['封面图'],
      currentTitle: '封面图',
      provider: 'none',
    })
    return {
      success: false,
      message: result.stderr || result.stdout || '封面图生成失败。',
      data: {
        updatedMarkdown: payload.markdown,
        prompts: [],
        outputDir,
        provider: 'none',
        planPath: promptPath,
        promptsPath: promptPath,
        resultsPath,
      },
    }
  }

  const updatedMarkdown = `# ${title}\n\n![封面图](${markdownImagePath})\n`
  const resolvedProvider = mapCoverProviderToIllustrationProvider(parsed?.provider)

  updateTaskStatus({
    completed: 1,
    successCount: 1,
    failureCount: 0,
    failedTitles: [],
    currentTitle: '封面图',
    provider: resolvedProvider,
  })

  const promptItem: IllustrationPromptItem = {
    index: 1,
    title: '封面图',
    filename: 'cover.png',
    diagramType: settings.type,
    type: settings.type,
    style: `${settings.palette}/${settings.rendering}`,
    prompt,
    promptFile: promptPath,
    outputPath: finalImagePath,
    markdownImagePath,
    ok: true,
  }

  return {
    success: true,
    message: '封面图生成完成（baoyu-cover-image）。',
    data: {
      updatedMarkdown,
      prompts: [promptItem],
      outputDir,
      provider: resolvedProvider,
      planPath: promptPath,
      promptsPath: promptPath,
      resultsPath,
    },
  }
}

async function prepareIllustrationPlan(payload: NormalizedIllustrationPayload): Promise<OperationResult<PreparedIllustrationPlan>> {
  const preferences = await loadBaoyuPreferences()
  const languageInstruction = resolveLanguageInstruction(preferences)
  const watermarkLine = buildWatermarkLine(preferences)
  const paths = getSkillPaths()
  const articleTitle = sanitizeName(payload.title?.trim() || extractH1Title(payload.markdown))
  const sections = splitSections(payload.markdown, payload.sectionMode)

  if (!sections.length) {
    return {
      success: false,
      message: '当前 Markdown 没有可配图的 H2/H3 段落。',
    }
  }

  const today = new Date()
  const dateSegment = `${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getDate()).padStart(2, '0')}`
  const outputDir = join(paths.illustrationOutputRoot, `${dateSegment}-${createSlug(articleTitle)}`)
  const promptDir = join(outputDir, 'prompts')
  const planPath = join(outputDir, '配图方案.md')
  const outlinePath = join(outputDir, 'outline.md')
  const promptsPath = join(outputDir, 'prompts.json')
  const promptsIndexPath = join(outputDir, 'prompts-index.json')
  const resultsPath = join(outputDir, 'generation-results.json')

  await mkdir(outputDir, { recursive: true })
  await mkdir(promptDir, { recursive: true })

  let prompts: IllustrationPromptItem[] = []
  let resolvedType = payload.mode === 'advanced' ? payload.advanced.type : 'basic'
  let resolvedStyle = payload.mode === 'advanced' ? payload.advanced.style : payload.style
  let resolvedDensity = payload.mode === 'advanced' ? payload.advanced.density : 'per-section'

  if (payload.mode === 'advanced') {
    const candidateSections = pickSectionsByDensity(sections, payload.advanced.density, payload.maxImages)
    const articleType =
      payload.advanced.type === 'auto'
        ? inferAdvancedType(`${articleTitle}\n${candidateSections.map((section) => `${section.title}\n${section.body}`).join('\n')}`)
        : payload.advanced.type === 'mixed'
          ? inferAdvancedType(articleTitle)
          : payload.advanced.type

    const canonicalStyle = resolveAdvancedStyle(payload.advanced.style, articleType, preferences)
    resolvedStyle = canonicalStyle
    resolvedType = payload.advanced.type === 'mixed' ? 'mixed' : articleType

    prompts = candidateSections.map((section, sectionIndex) => {
      const sectionType =
        payload.advanced.type === 'mixed'
          ? inferAdvancedType(`${section.title}\n${section.body}`)
          : payload.advanced.type === 'auto'
            ? articleType
            : payload.advanced.type

      const promptBody = buildAdvancedPromptBody({
        title: section.title,
        body: section.body,
        type: sectionType as ResolvedIllustrationType,
        style: canonicalStyle,
        languageInstruction,
        watermarkLine,
        aspectRatio: payload.aspectRatio,
      })

      const fileStem = `${String(sectionIndex + 1).padStart(2, '0')}-${sectionType}-${createSlug(section.title)}`
      const outputPath = join(outputDir, `${fileStem}.png`)
      const promptFile = join(promptDir, `${fileStem}.md`)

      return {
        index: sectionIndex + 1,
        title: section.title,
        filename: `${fileStem}.png`,
        diagramType: sectionType,
        type: sectionType,
        style: canonicalStyle,
        prompt: promptBody,
        promptFile,
        outputPath,
        markdownImagePath: pathToFileURL(outputPath).href,
        ok: false,
      }
    })
  } else {
    const effectiveSections = payload.maxImages ? sections.slice(0, payload.maxImages) : sections
    prompts = effectiveSections.map((section, sectionIndex) => {
      const promptResult = buildBasicPromptBody(section.title, section.body, payload.style, languageInstruction, payload.aspectRatio)
      const fileStem = `${String(sectionIndex + 1).padStart(2, '0')}-${createSlug(section.title)}`
      const outputPath = join(outputDir, `${fileStem}.png`)
      const promptFile = join(promptDir, `${fileStem}.md`)

      return {
        index: sectionIndex + 1,
        title: section.title,
        filename: `${fileStem}.png`,
        diagramType: promptResult.diagramType,
        type: promptResult.diagramType,
        style: payload.style,
        prompt: promptResult.prompt,
        promptFile,
        outputPath,
        markdownImagePath: pathToFileURL(outputPath).href,
        ok: false,
      }
    })
  }

  if (!prompts.length) {
    return {
      success: false,
      message: '当前筛选条件下没有可生成的配图项。',
    }
  }

  await Promise.all(
    prompts.map((promptItem) =>
      writeFile(
        promptItem.promptFile!,
        buildPromptFileContent(
          {
            illustration_id: String(promptItem.index).padStart(2, '0'),
            type: promptItem.type || promptItem.diagramType,
            style: promptItem.style || resolvedStyle,
          },
          promptItem.prompt
        ),
        'utf-8'
      )
    )
  )

  const outlineMarkdown = buildOutlineMarkdown({
    mode: payload.mode,
    style: String(resolvedStyle),
    type: String(resolvedType),
    density: resolvedDensity,
    imageCount: prompts.length,
    prompts,
  })

  const planMarkdown = buildPlanMarkdown({
    articleTitle,
    mode: payload.mode,
    style: String(resolvedStyle),
    type: String(resolvedType),
    density: resolvedDensity,
    provider: payload.provider ?? 'auto',
    outputDir,
    prompts,
  })

  await writeFile(planPath, planMarkdown, 'utf-8')
  await writeFile(outlinePath, outlineMarkdown, 'utf-8')
  await writeFile(
    promptsPath,
    JSON.stringify(
      prompts.map((item) => ({
        index: item.index,
        title: item.title,
        filename: item.filename,
        type: item.type,
        style: item.style,
        diagram_type: item.diagramType,
        prompt_file: item.promptFile,
        prompt: item.prompt,
      })),
      null,
      2
    ),
    'utf-8'
  )
  await writeFile(
    promptsIndexPath,
    JSON.stringify(
      prompts.map((item) => ({
        index: item.index,
        title: item.title,
        type: item.type,
        style: item.style,
        prompt_file: item.promptFile,
        image_file: item.outputPath,
      })),
      null,
      2
    ),
    'utf-8'
  )

  if (!existsSync(resultsPath)) {
    await writeFile(resultsPath, JSON.stringify([], null, 2), 'utf-8')
  }

  return {
    success: true,
    message: `已生成配图方案，待执行 ${prompts.length} 张配图。`,
    data: {
      articleTitle,
      outputDir,
      resolvedType: String(resolvedType),
      resolvedStyle: String(resolvedStyle),
      resolvedDensity,
      prompts,
      planPath,
      outlinePath,
      promptsPath,
      promptsIndexPath,
      resultsPath,
    },
  }
}

async function executePromptBatch(payload: {
  promptItems: IllustrationPromptItem[]
  markdown: string
  pythonCommand: string
  providerChoice: { provider: Exclude<IllustrationProvider, 'none'>; apiKey: string }
  existingResults?: IllustrationGenerationResult[]
  resultsPath: string
  mode: IllustrationMode
  aspectRatio: IllustrationAspectRatio
}) {
  const paths = getSkillPaths()
  const results: IllustrationGenerationResult[] = []
  const mergedMap = new Map<string, IllustrationGenerationResult>(
    (payload.existingResults || []).map((item) => [item.title, item])
  )
  let nextIndex = 0

  const recalcStatus = (currentTitle: string, ok: boolean) => {
    const batchSuccessCount = results.filter((item) => item.ok).length
    const batchFailureCount = results.length - batchSuccessCount
    const failedTitles = results.filter((item) => !item.ok).map((item) => item.title)
    const mergedResults = sortResults(Array.from(mergedMap.values()))

    updateTaskStatus({
      completed: results.length,
      successCount: batchSuccessCount,
      failureCount: batchFailureCount,
      failedTitles,
      currentTitle,
      updatedMarkdown: insertImagesIntoMarkdown(payload.markdown, mergedResults),
      message: ok
        ? `已完成 ${results.length}/${payload.promptItems.length}：${currentTitle}`
        : `生成失败 ${results.length}/${payload.promptItems.length}：${currentTitle}`,
    })
  }

  const runSinglePrompt = async (promptItem: IllustrationPromptItem) => {
    updateTaskStatus({
      currentTitle: promptItem.title,
      message: `正在生成 ${Math.min(nextIndex, payload.promptItems.length)}/${payload.promptItems.length}：${promptItem.title}`,
    })

    pushLog(
      'illustration',
      `[${payload.mode === 'advanced' ? 'advanced' : 'basic'}] 生成配图 ${promptItem.index}/${payload.promptItems.length}：${promptItem.title}`
    )

    const commandResult = await runCommand(payload.pythonCommand, [
      paths.illustrationScriptPath,
      '--provider',
      payload.providerChoice.provider,
      '--prompt',
      promptItem.prompt,
      '--output',
      promptItem.outputPath,
      '--aspect-ratio',
      payload.aspectRatio,
      '--resolution',
      '2K',
      '--poll-timeout',
      '300',
    ], {
      cwd: paths.illustrationDir,
      env:
        payload.providerChoice.provider === 'grsai'
          ? { GRSAI_API_KEY: payload.providerChoice.apiKey }
          : { GEMINI_API_KEY: payload.providerChoice.apiKey },
    })

    const ok = commandResult.exitCode === 0 && existsSync(promptItem.outputPath)
    const bytes = ok ? (await stat(promptItem.outputPath)).size : 0
    const resultItem = createGenerationResultFromPrompt(promptItem, ok, bytes)

    results.push(resultItem)
    mergedMap.set(resultItem.title, resultItem)
    recalcStatus(promptItem.title, ok)

    if (!ok) {
      pushLog(
        'illustration',
        `配图失败：${promptItem.title} -> ${commandResult.stderr || commandResult.stdout || '未知错误'}`
      )
    }

    await sleep(2000)
  }

  const worker = async () => {
    while (nextIndex < payload.promptItems.length) {
      const current = payload.promptItems[nextIndex]
      nextIndex += 1
      await runSinglePrompt(current)
    }
  }

  const workerCount = Math.min(ILLUSTRATION_CONCURRENCY, payload.promptItems.length)
  await Promise.all(Array.from({ length: workerCount }, () => worker()))

  const mergedResults = sortResults(Array.from(mergedMap.values()))
  await writeStoredResults(payload.resultsPath, mergedResults)

  return {
    batchResults: sortResults(results),
    mergedResults,
    updatedMarkdown: insertImagesIntoMarkdown(payload.markdown, mergedResults),
  }
}

async function readGallery(folderPath: string): Promise<IllustrationGallery | null> {
  const folderName = folderPath.split(/[/\\]/).pop() || folderPath
  const planPath = existsSync(join(folderPath, '配图方案.md'))
    ? join(folderPath, '配图方案.md')
    : existsSync(join(folderPath, 'outline.md'))
      ? join(folderPath, 'outline.md')
      : undefined
  const promptsPath = existsSync(join(folderPath, 'prompts.json'))
    ? join(folderPath, 'prompts.json')
    : existsSync(join(folderPath, 'prompts-index.json'))
      ? join(folderPath, 'prompts-index.json')
      : undefined
  const resultsPath = join(folderPath, 'generation-results.json')

  if (!existsSync(resultsPath)) {
    return null
  }

  try {
    const raw = await readFile(resultsPath, 'utf-8')
    const parsed = JSON.parse(raw) as Array<{
      index: number
      title: string
      file: string
      ok: boolean
      bytes?: number
      markdownImagePath?: string
    }>

    const images: IllustrationGalleryImage[] = parsed.map((item) => ({
      index: item.index,
      title: item.title,
      file: item.file,
      ok: item.ok,
      bytes: item.bytes ?? 0,
      markdownImagePath: item.markdownImagePath || pathToFileURL(item.file).href,
    }))

    return {
      folderName,
      folderPath,
      articleTitle: folderName.replace(/^\d{4}-/, ''),
      planPath,
      promptsPath,
      resultsPath,
      images,
    }
  } catch {
    return null
  }
}

function sortGallery(galleries: IllustrationGallery[], articleTitle: string) {
  const slug = createSlug(articleTitle).toLowerCase()
  return galleries.sort((left, right) => {
    const leftScore = left.folderName.toLowerCase().includes(slug) ? 1 : 0
    const rightScore = right.folderName.toLowerCase().includes(slug) ? 1 : 0
    if (leftScore !== rightScore) return rightScore - leftScore
    return right.folderName.localeCompare(left.folderName)
  })
}

function createInitialTaskStatus(): IllustrationTaskStatus {
  return {
    running: false,
    provider: 'none',
    mode: 'basic',
    style: 'blueprint',
    type: 'infographic',
    density: 'per-section',
    concurrency: ILLUSTRATION_CONCURRENCY,
    sectionMode: 'h2-h3',
    aspectRatio: DEFAULT_ASPECT_RATIO,
    maxImages: null,
    total: 0,
    completed: 0,
    successCount: 0,
    failureCount: 0,
    currentTitle: '',
    failedTitles: [],
    message: '暂无配图任务。',
  }
}

let currentTaskStatus: IllustrationTaskStatus = createInitialTaskStatus()
let lastTaskContext: IllustrationTaskContext | null = null

function updateTaskStatus(patch: Partial<IllustrationTaskStatus>) {
  currentTaskStatus = {
    ...currentTaskStatus,
    ...patch,
  }
}

async function generateIllustrationsAndInsert(
  rawPayload: {
    markdown: string
    title?: string
    target?: IllustrationTaskTarget
    coverStylePreset?: CoverStylePreset
    mode?: IllustrationMode
    style?: BasicIllustrationStyle
    provider?: 'auto' | Exclude<IllustrationProvider, 'none'>
    sectionMode?: IllustrationSectionMode
    aspectRatio?: IllustrationAspectRatio
    maxImages?: number | null
    advanced?: IllustrationAdvancedSettings
  }
): Promise<OperationResult<IllustrationResultPayload>> {
  const payload = normalizePayload(rawPayload)
  if (payload.target === 'cover') {
    lastTaskContext = null
    return runCoverSkillTask(payload)
  }

  const pythonEnv = await getEnvironmentStatus()

  if (!pythonEnv.python_found || !pythonEnv.python_ok || !pythonEnv.python_cmd) {
    return {
      success: false,
      message: pythonEnv.install_hint || '当前环境缺少可用 Python，无法执行自动配图。',
    }
  }

  const planResult = await prepareIllustrationPlan(payload)
  if (!planResult.success || !planResult.data) {
    return {
      success: false,
      message: planResult.message,
    }
  }

  const providerChoice = await chooseProvider(payload.provider)
  const {
    articleTitle,
    outputDir,
    resolvedType,
    resolvedStyle,
    resolvedDensity,
    prompts,
    planPath,
    outlinePath,
    promptsPath,
    promptsIndexPath,
    resultsPath,
  } = planResult.data

  lastTaskContext = {
    payload,
    prompts,
    outputDir,
    planPath,
    outlinePath,
    promptsPath,
    promptsIndexPath,
    resultsPath,
  }

  updateTaskStatus({
    provider: providerChoice?.provider ?? 'none',
    mode: payload.mode,
    style: resolvedStyle,
    type: resolvedType,
    density: resolvedDensity,
    total: prompts.length,
    message: providerChoice?.apiKey
      ? `开始批量配图，共 ${prompts.length} 张。`
      : '已生成 outline.md 和 prompts/，但当前没有检测到可用 API key。',
    outputDir,
  })

  if (!providerChoice?.apiKey) {
    await writeStoredResults(resultsPath, [])
    return {
      success: false,
      message: '已生成配图方案和 prompts/，但当前没有检测到 `GRSAI_API_KEY` 或 `GEMINI_API_KEY`，还无法真正出图。',
      data: {
        updatedMarkdown: payload.markdown,
        prompts,
        outputDir,
        provider: 'none',
        planPath,
        promptsPath,
        resultsPath,
      },
    }
  }

  pushLog(
    'illustration',
    `开始批量配图：${articleTitle}，共 ${prompts.length} 张，并发 ${ILLUSTRATION_CONCURRENCY}，模式 ${payload.mode}`
  )

  const { batchResults, mergedResults, updatedMarkdown } = await executePromptBatch({
    promptItems: prompts,
    markdown: payload.markdown,
    pythonCommand: pythonEnv.python_cmd!,
    providerChoice,
    resultsPath,
    mode: payload.mode,
    aspectRatio: payload.aspectRatio,
  })

  const okCount = batchResults.filter((item) => item.ok).length
  pushLog('illustration', `批量配图完成：成功 ${okCount}/${batchResults.length}`)

  return {
    success: okCount > 0,
    message:
      okCount === batchResults.length
        ? `批量配图完成，已插入 ${okCount} 张图片。`
        : okCount > 0
          ? `批量配图部分完成，成功 ${okCount}/${batchResults.length} 张，已把成功图片插回 Markdown。`
          : '批量配图执行完成，但没有成功生成图片。',
    data: {
      updatedMarkdown,
      prompts,
      outputDir,
      provider: providerChoice.provider,
      planPath: existsSync(outlinePath) ? outlinePath : planPath,
      promptsPath: existsSync(promptsIndexPath) ? promptsIndexPath : promptsPath,
      resultsPath,
    },
  }
}

export async function startIllustrationTask(payload: {
  markdown: string
  title?: string
  target?: IllustrationTaskTarget
  coverStylePreset?: CoverStylePreset
  mode?: IllustrationMode
  style?: BasicIllustrationStyle
  provider?: 'auto' | Exclude<IllustrationProvider, 'none'>
  sectionMode?: IllustrationSectionMode
  aspectRatio?: IllustrationAspectRatio
  maxImages?: number | null
  advanced?: IllustrationAdvancedSettings
}): Promise<OperationResult<IllustrationTaskStatus>> {
  if (currentTaskStatus.running) {
    return {
      success: false,
      message: '当前已有配图任务在运行，请等待完成。',
      data: currentTaskStatus,
    }
  }

  const normalized = normalizePayload(payload)

  currentTaskStatus = createInitialTaskStatus()
  updateTaskStatus({
    running: true,
    mode: normalized.mode,
    style: normalized.mode === 'advanced' ? normalized.advanced.style : normalized.style,
    type: normalized.mode === 'advanced' ? normalized.advanced.type : 'infographic',
    density: normalized.mode === 'advanced' ? normalized.advanced.density : 'per-section',
    concurrency: ILLUSTRATION_CONCURRENCY,
    sectionMode: normalized.sectionMode,
    aspectRatio: normalized.aspectRatio,
    maxImages: normalized.maxImages,
    message: '正在初始化配图任务...',
  })

  void generateIllustrationsAndInsert(normalized)
    .then((result) => {
      updateTaskStatus({
        running: false,
        provider: result.data?.provider ?? currentTaskStatus.provider,
        total: result.data?.prompts.length ?? currentTaskStatus.total,
        message: result.message,
        outputDir: result.data?.outputDir,
        updatedMarkdown: result.data?.updatedMarkdown,
      })
    })
    .catch((error) => {
      updateTaskStatus({
        running: false,
        message: error instanceof Error ? error.message : '配图任务异常结束。',
      })
    })

  return {
    success: true,
    message: currentTaskStatus.message,
    data: currentTaskStatus,
  }
}

export function getIllustrationTaskStatus(): IllustrationTaskStatus {
  return currentTaskStatus
}

export async function listIllustrationGallery(payload: {
  title?: string
  markdown: string
}): Promise<OperationResult<IllustrationGallery[]>> {
  const paths = getSkillPaths()
  const articleTitle = sanitizeName(payload.title?.trim() || extractH1Title(payload.markdown))
  const articleSlug = createSlug(articleTitle).toLowerCase()

  if (!existsSync(paths.illustrationOutputRoot)) {
    return {
      success: true,
      message: '当前还没有任何配图输出目录。',
      data: [],
    }
  }

  const entries = await readdir(paths.illustrationOutputRoot, { withFileTypes: true })
  const directories = entries.filter((entry) => entry.isDirectory()).map((entry) => join(paths.illustrationOutputRoot, entry.name))
  const galleries = (await Promise.all(directories.map((directory) => readGallery(directory)))).filter(Boolean) as IllustrationGallery[]
  const matched = galleries.filter((gallery) => gallery.folderName.toLowerCase().includes(articleSlug))

  return {
    success: true,
    message: matched.length ? '已同步当前文章图库。' : '当前标题下还没有可用图库。',
    data: sortGallery(matched, articleTitle),
  }
}

export async function syncGalleryToMarkdown(payload: {
  markdown: string
  folderPath: string
}): Promise<OperationResult<{ updatedMarkdown: string; gallery?: IllustrationGallery }>> {
  const gallery = await readGallery(payload.folderPath)
  if (!gallery) {
    return {
      success: false,
      message: '所选图库缺少 `generation-results.json`，暂时无法同步。',
    }
  }

  const updatedMarkdown = insertImagesIntoMarkdown(
    payload.markdown,
    gallery.images.map((image) => ({
      index: image.index,
      title: image.title,
      file: image.file,
      ok: image.ok,
      bytes: image.bytes,
      markdownImagePath: image.markdownImagePath,
    }))
  )

  return {
    success: true,
    message: `已把图库「${gallery.folderName}」同步回当前 Markdown。`,
    data: {
      updatedMarkdown,
      gallery,
    },
  }
}

export async function retryFailedIllustrations(): Promise<OperationResult<IllustrationTaskStatus>> {
  if (currentTaskStatus.running) {
    return {
      success: false,
      message: '当前配图任务仍在运行，暂时不能重试失败项。',
      data: currentTaskStatus,
    }
  }

  if (!lastTaskContext) {
    return {
      success: false,
      message: '还没有可重试的历史配图任务。',
      data: currentTaskStatus,
    }
  }

  const taskContext = lastTaskContext
  const failedPrompts = taskContext.prompts.filter((prompt) => currentTaskStatus.failedTitles.includes(prompt.title))
  if (!failedPrompts.length) {
    return {
      success: false,
      message: '当前没有失败项可重试。',
      data: currentTaskStatus,
    }
  }

  const pythonEnv = await getEnvironmentStatus()
  if (!pythonEnv.python_found || !pythonEnv.python_ok || !pythonEnv.python_cmd) {
    return {
      success: false,
      message: pythonEnv.install_hint || '当前环境缺少可用 Python，无法重试失败项。',
      data: currentTaskStatus,
    }
  }

  const providerChoice = await chooseProvider(taskContext.payload.provider)
  if (!providerChoice?.apiKey) {
    return {
      success: false,
      message: '当前没有可用 API key，无法重试失败项。',
      data: currentTaskStatus,
    }
  }

  const existingResults = await readStoredResults(taskContext.resultsPath)

  updateTaskStatus({
    running: true,
    provider: providerChoice.provider,
    aspectRatio: taskContext.payload.aspectRatio,
    total: failedPrompts.length,
    completed: 0,
    successCount: 0,
    failureCount: 0,
    failedTitles: [],
    currentTitle: '',
    message: `开始重试失败项，共 ${failedPrompts.length} 张。`,
  })

  const { batchResults, updatedMarkdown } = await executePromptBatch({
    promptItems: failedPrompts,
    markdown: taskContext.payload.markdown,
    pythonCommand: pythonEnv.python_cmd!,
    providerChoice,
    existingResults,
    resultsPath: taskContext.resultsPath,
    mode: taskContext.payload.mode,
    aspectRatio: taskContext.payload.aspectRatio,
  })

  const remainingFailed = batchResults.filter((item) => !item.ok).map((item) => item.title)

  updateTaskStatus({
    running: false,
    failedTitles: remainingFailed,
    updatedMarkdown,
    message:
      batchResults.filter((item) => item.ok).length === failedPrompts.length
        ? '失败项已全部重试成功。'
        : '失败项重试完成，仍有部分失败。',
  })

  return {
    success: true,
    message: currentTaskStatus.message,
    data: currentTaskStatus,
  }
}



