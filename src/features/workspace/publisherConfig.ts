import type { CSSProperties } from 'react'

import type {
  AdvancedIllustrationStyle,
  AdvancedIllustrationType,
  CoverStylePreset,
  IllustrationAspectRatio,
  IllustrationDensity,
  IllustrationMode,
  PreviewCustomization,
  PreviewThemeTab,
  ThemeInfo,
} from '../../types/contracts'
import type { CopyThemeConfig } from './previewCopy'

export const DEFAULT_PREVIEW_CUSTOMIZATION: PreviewCustomization = {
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
}

export const CONTENT_BACKGROUND_OPTIONS = ['#ffffff', '#fffaf2', '#fff6f6', '#f7fbff']
export const OUTER_BACKGROUND_OPTIONS = ['#ffffff', '#f8fafc', '#fff7ed', '#fef2f2']
export const TEXT_COLOR_OPTIONS = ['#0f172a', '#1f2937', '#334155', '#475569', '#6b7280', '#7c2d12', '#166534', '#1d4ed8']
export const ACCENT_COLOR_OPTIONS = ['#2f6df6', '#7d4edd', '#e86f43', '#f25c54', '#16a26d', '#4d9c43', '#c89b44', '#ef6f91']
export const LIGHT_TEXT_COLOR_OPTIONS = ['#ffffff', '#f8fafc', '#f1f5f9', '#fefce8', '#fdf2f8', '#ecfeff', '#fffbeb', '#e0f2fe']

export const ADVANCED_TYPE_OPTIONS: Array<{ value: AdvancedIllustrationType; label: string }> = [
  { value: 'auto', label: '智能推荐' },
  { value: 'mixed', label: '混合类型' },
  { value: 'infographic', label: '信息图' },
  { value: 'flowchart', label: '流程图' },
  { value: 'framework', label: '框架图' },
  { value: 'comparison', label: '对比图' },
  { value: 'timeline', label: '时间线' },
  { value: 'scene', label: '场景图' },
]

export const ADVANCED_STYLE_OPTIONS: Array<{ value: AdvancedIllustrationStyle; label: string }> = [
  { value: 'auto', label: '自动风格' },
  { value: 'vector', label: '矢量信息图' },
  { value: 'minimal-flat', label: '极简扁平' },
  { value: 'sci-fi', label: '科幻蓝图' },
  { value: 'hand-drawn', label: '手绘草图' },
  { value: 'editorial', label: '编辑杂志风' },
  { value: 'scene', label: '叙事情境' },
  { value: 'blueprint', label: '技术蓝图' },
  { value: 'notion', label: 'Notion 极简' },
  { value: 'warm', label: '暖调插画' },
  { value: 'elegant', label: '优雅商务' },
  { value: 'scientific', label: '科学示意' },
  { value: 'watercolor', label: '水彩插画' },
]

export const DENSITY_OPTIONS: Array<{ value: IllustrationDensity; label: string }> = [
  { value: 'minimal', label: '精简（1-2 张）' },
  { value: 'balanced', label: '均衡（3-5 张）' },
  { value: 'per-section', label: '按章节' },
  { value: 'rich', label: '高密度（6+ 张）' },
]

export const COVER_ASPECT_RATIO_OPTIONS: Array<{ value: IllustrationAspectRatio; label: string }> = [
  { value: '1:1', label: '1:1' },
  { value: '16:9', label: '16:9' },
  { value: '9:16', label: '9:16' },
  { value: '4:3', label: '4:3' },
  { value: '3:4', label: '3:4' },
  { value: '3:2', label: '3:2' },
  { value: '2:3', label: '2:3' },
  { value: '5:4', label: '5:4' },
  { value: '4:5', label: '4:5' },
  { value: '21:9', label: '21:9' },
]

export const COVER_STYLE_PRESET_OPTIONS: Array<{ value: CoverStylePreset; label: string }> = [
  { value: 'auto', label: '自动（按内容判断）' },
  { value: 'elegant', label: '优雅商务' },
  { value: 'blueprint', label: '蓝图科技' },
  { value: 'chalkboard', label: '黑板粉笔' },
  { value: 'dark-atmospheric', label: '暗色氛围' },
  { value: 'editorial-infographic', label: '编辑信息图' },
  { value: 'fantasy-animation', label: '幻想动画' },
  { value: 'flat-doodle', label: '扁平涂鸦' },
  { value: 'intuition-machine', label: '复古机能' },
  { value: 'minimal', label: '极简' },
  { value: 'nature', label: '自然' },
  { value: 'notion', label: 'Notion 极简' },
  { value: 'pixel-art', label: '像素风' },
  { value: 'playful', label: '活泼手绘' },
  { value: 'retro', label: '复古' },
  { value: 'sketch-notes', label: '手绘笔记' },
  { value: 'vector-illustration', label: '矢量插画' },
  { value: 'vintage', label: '怀旧复古' },
  { value: 'warm', label: '暖调' },
  { value: 'warm-flat', label: '暖调扁平' },
  { value: 'watercolor', label: '水彩' },
]

export const ILLUSTRATION_MODE_LABELS: Record<IllustrationMode, string> = {
  basic: '基础模式',
  advanced: '高级模式',
}

export const ILLUSTRATION_TYPE_LABELS: Record<string, string> = {
  auto: '智能推荐',
  mixed: '混合类型',
  infographic: '信息图',
  scene: '场景图',
  flowchart: '流程图',
  comparison: '对比图',
  framework: '框架图',
  timeline: '时间线',
  basic: '基础配图',
}

export const ILLUSTRATION_STYLE_LABELS: Record<string, string> = {
  auto: '自动风格',
  vector: '矢量信息图',
  'minimal-flat': '极简扁平',
  'sci-fi': '科幻蓝图',
  'hand-drawn': '手绘草图',
  editorial: '编辑杂志风',
  scene: '叙事情境',
  blueprint: '技术蓝图',
  notion: 'Notion 极简',
  warm: '暖调插画',
  elegant: '优雅商务',
  scientific: '科学示意',
  watercolor: '水彩插画',
  'vector-illustration': '矢量信息图',
  sketch: '手绘草图',
}

export const ILLUSTRATION_DENSITY_LABELS: Record<IllustrationDensity, string> = {
  minimal: '精简',
  balanced: '均衡',
  'per-section': '按章节',
  rich: '高密度',
}

export type SystemThemePreset = {
  key: string
  name: string
  accent: string
  soft: string
  text: string
  codeBg: string
  codeColor: string
  colorful?: boolean
}

export const SYSTEM_THEME_PRESETS: SystemThemePreset[] = [
  {
    key: 'terracotta',
    name: '赤陶橙',
    accent: '#e86f43',
    soft: '#fff0e9',
    text: '#3a2a24',
    codeBg: '#2b1912',
    codeColor: '#fff0e8',
  },
  {
    key: 'china-red',
    name: '中国红',
    accent: '#f25c54',
    soft: '#fff0ef',
    text: '#352321',
    codeBg: '#2b1718',
    codeColor: '#fff0f0',
  },
  {
    key: 'tech-blue',
    name: '科技蓝',
    accent: '#2f6df6',
    soft: '#eef4ff',
    text: '#1f2937',
    codeBg: '#111827',
    codeColor: '#f8fafc',
  },
  {
    key: 'warm-orange',
    name: '暖阳橙',
    accent: '#f08b2c',
    soft: '#fff5ea',
    text: '#3b2c20',
    codeBg: '#2c1f12',
    codeColor: '#fff3e6',
  },
  {
    key: 'bronze-gold',
    name: '古铜金',
    accent: '#c89b44',
    soft: '#faf5e7',
    text: '#332c1e',
    codeBg: '#2b2416',
    codeColor: '#f9f3df',
  },
  {
    key: 'grass-green',
    name: '青草绿',
    accent: '#4d9c43',
    soft: '#eef8ed',
    text: '#233226',
    codeBg: '#17271b',
    codeColor: '#edf9ef',
  },
  {
    key: 'elegant-purple',
    name: '典雅紫',
    accent: '#7d4edd',
    soft: '#f5efff',
    text: '#2e2440',
    codeBg: '#1f1830',
    codeColor: '#f2eeff',
  },
  {
    key: 'soft-pink',
    name: '柔和粉',
    accent: '#ef6f91',
    soft: '#fff1f5',
    text: '#3b2630',
    codeBg: '#2f1b24',
    codeColor: '#fff0f4',
  },
  {
    key: 'emerald-green',
    name: '翡翠绿',
    accent: '#16a26d',
    soft: '#e9fbf4',
    text: '#1e332c',
    codeBg: '#152621',
    codeColor: '#ebfaf5',
  },
  {
    key: 'custom-lab',
    name: '自定义',
    accent: '#667eea',
    soft: '#eef2ff',
    text: '#232c46',
    codeBg: '#1a2034',
    codeColor: '#eef3ff',
    colorful: true,
  },
]

export function getSystemThemePreset(key: string) {
  return (
    SYSTEM_THEME_PRESETS.find((preset) => preset.key === key) ??
    SYSTEM_THEME_PRESETS.find((preset) => preset.key === 'tech-blue')!
  )
}

export function getThemeDisplayName(tab: PreviewThemeTab, systemKey: string, themes: ThemeInfo[], themeId: string) {
  if (tab === 'system') {
    return getSystemThemePreset(systemKey).name
  }
  return themes.find((theme) => theme.id === themeId)?.name || '我的主题'
}

export function buildPreviewVars(themeKey: string, customization: PreviewCustomization) {
  const preset = getSystemThemePreset(themeKey)
  return {
    '--theme-accent': preset.accent,
    '--theme-soft': preset.soft,
    '--theme-text': customization.textColor || preset.text,
    '--theme-heading-color': customization.headingColor || preset.accent,
    '--theme-code-bg': preset.codeBg,
    '--theme-code-color': preset.codeColor,
    '--theme-heading-font-size': `${customization.headingFontSize}px`,
    '--theme-subheading-font-size': `${customization.subheadingFontSize}px`,
    '--theme-subheading-radius': `${customization.subheadingRadius}px`,
    '--theme-subheading-bg': customization.subheadingBackground || preset.accent,
    '--theme-subheading-text': customization.subheadingTextColor || '#ffffff',
    '--theme-font-size': `${customization.fontSize}px`,
    '--theme-paragraph-gap': `${customization.paragraphSpacing}em`,
    '--theme-content-bg': customization.contentBackground,
    '--theme-content-radius': `${customization.contentRadius}px`,
    '--theme-outer-bg': customization.outerBackground,
    '--theme-outer-padding': `${customization.outerPadding}px`,
    '--theme-outer-radius': `${customization.outerRadius}px`,
  } as CSSProperties
}

export function buildWorkspaceThemeVars(themeKey: string) {
  const preset = getSystemThemePreset(themeKey)
  return {
    '--workspace-accent': preset.accent,
    '--workspace-soft': preset.soft,
    '--workspace-text': preset.text,
    '--primary-accent': preset.accent,
    '--primary-glow': `color-mix(in srgb, ${preset.accent} 35%, transparent)`,
  } as CSSProperties
}

export function buildCopyThemeConfig(themeKey: string, customization: PreviewCustomization): CopyThemeConfig {
  const preset = getSystemThemePreset(themeKey)
  return {
    accent: preset.accent,
    soft: preset.soft,
    text: customization.textColor || preset.text,
    headingColor: customization.headingColor || preset.accent,
    codeBg: preset.codeBg,
    codeColor: preset.codeColor,
    headingFontSize: customization.headingFontSize,
    subheadingFontSize: customization.subheadingFontSize,
    subheadingRadius: customization.subheadingRadius,
    subheadingBackground: customization.subheadingBackground || preset.accent,
    subheadingTextColor: customization.subheadingTextColor || '#ffffff',
    fontSize: customization.fontSize,
    paragraphGap: customization.paragraphSpacing,
    contentBackground: customization.contentBackground,
    contentRadius: customization.contentRadius,
    outerBackground: customization.outerBackground,
    outerPadding: customization.outerPadding,
    outerRadius: customization.outerRadius,
  }
}
