import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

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
} from '../types/contracts'
import { ThreePanelLayout } from './ThreePanelLayout'

const PROVIDER_OPTIONS: Array<{ value: ImageProvider; label: string }> = [
  { value: 'auto', label: '自动选择' },
  { value: 'grsai', label: 'GRSAI' },
  { value: 'google', label: 'Google' },
  { value: 'openai', label: 'OpenAI' },
  { value: 'dashscope', label: 'DashScope' },
]

const ART_OPTIONS: Array<{ value: ComicArtStyle; label: string }> = [
  { value: 'ligne-claire', label: '清线' },
  { value: 'manga', label: '日漫' },
  { value: 'realistic', label: '写实' },
  { value: 'ink-brush', label: '水墨' },
  { value: 'chalk', label: '粉笔' },
]

const TONE_OPTIONS: Array<{ value: ComicTone; label: string }> = [
  { value: 'neutral', label: '中性' },
  { value: 'warm', label: '温暖' },
  { value: 'dramatic', label: '戏剧化' },
  { value: 'romantic', label: '浪漫' },
  { value: 'energetic', label: '活力' },
  { value: 'vintage', label: '复古' },
  { value: 'action', label: '动作' },
]

const LAYOUT_OPTIONS: Array<{ value: ComicLayout; label: string }> = [
  { value: 'standard', label: '标准分镜' },
  { value: 'cinematic', label: '电影感' },
  { value: 'dense', label: '高密度' },
  { value: 'splash', label: '大画幅' },
  { value: 'mixed', label: '混合布局' },
  { value: 'webtoon', label: '条漫' },
]

const ASPECT_OPTIONS: Array<{ value: ComicAspectRatio; label: string }> = [
  { value: '3:4', label: '3:4 竖版' },
  { value: '4:3', label: '4:3 横版' },
  { value: '16:9', label: '16:9 宽屏' },
]

const LANGUAGE_OPTIONS: Array<{ value: ComicLanguage; label: string }> = [
  { value: 'auto', label: '自动检测' },
  { value: 'zh', label: '中文' },
  { value: 'en', label: '英文' },
  { value: 'ja', label: '日文' },
]

const AUDIENCE_OPTIONS = [
  { value: 'general', label: 'General readers' },
  { value: 'students', label: 'Students / learners' },
  { value: 'professionals', label: 'Industry professionals' },
  { value: 'children', label: 'Children / young readers' },
] as const

type ComicPreviewTab = 'analysis' | 'storyboard' | 'characters' | 'prompts' | 'pages'
type ComicAudience = (typeof AUDIENCE_OPTIONS)[number]['value']

interface ComicWorkspaceProps {
  workspaceMarkdown: string
  workspaceTitle: string
  onOpenConfig: () => void
  toPreviewImageSrc: (source?: string) => string
}

function extractTitle(markdown: string, fallback = '未命名知识漫画') {
  const match = markdown.replace(/^---[\s\S]*?---\s*/m, '').match(/^#\s+(.+)$/m)
  return match ? match[1].trim() : fallback
}

function getBaseName(filePath: string) {
  return filePath.split(/[\\/]/).pop() || filePath
}

function detectLanguageLabel(language: ComicLanguage) {
  return language === 'auto' ? '自动' : language
}

export function ComicWorkspace({
  workspaceMarkdown,
  workspaceTitle,
  onOpenConfig,
  toPreviewImageSrc,
}: ComicWorkspaceProps) {
  const [sourceMarkdown, setSourceMarkdown] = useState('')
  const [sourceTitle, setSourceTitle] = useState('')
  const [sourcePath, setSourcePath] = useState('')

  const [provider, setProvider] = useState<ImageProvider>('auto')
  const [art, setArt] = useState<ComicArtStyle>('ligne-claire')
  const [tone, setTone] = useState<ComicTone>('neutral')
  const [layout, setLayout] = useState<ComicLayout>('standard')
  const [aspect, setAspect] = useState<ComicAspectRatio>('3:4')
  const [language, setLanguage] = useState<ComicLanguage>('auto')

  const [preferences, setPreferences] = useState<ComicPreferences | null>(null)
  const [environmentStatus, setEnvironmentStatus] = useState<ComicEnvironmentStatus | null>(null)
  const [projects, setProjects] = useState<ComicProjectSummary[]>([])
  const [selectedProjectPath, setSelectedProjectPath] = useState('')
  const [projectDetail, setProjectDetail] = useState<ComicProjectDetail | null>(null)
  const [taskStatus, setTaskStatus] = useState<ComicTaskStatus | null>(null)
  const [comicMessage, setComicMessage] = useState('')
  const [previewTab, setPreviewTab] = useState<ComicPreviewTab>('analysis')
  const [selectedPromptPath, setSelectedPromptPath] = useState('')
  const [selectedPageNumber, setSelectedPageNumber] = useState<number | null>(null)
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [comicLogs, setComicLogs] = useState<string[]>([])
  const [audience, setAudience] = useState<ComicAudience>('general')
  const [reviewOutlineEnabled, setReviewOutlineEnabled] = useState(true)
  const [reviewPromptsEnabled, setReviewPromptsEnabled] = useState(true)
  const [confirmationDone, setConfirmationDone] = useState(false)
  const prevRunningRef = useRef(false)
  const selectedProjectPathRef = useRef('')

  const selectedPrompt = projectDetail?.promptFiles.find((item) => item.path === selectedPromptPath) || projectDetail?.promptFiles[0] || null
  const selectedPage = projectDetail?.pages.find((item) => item.pageNumber === selectedPageNumber) || projectDetail?.pages[0] || null
  const hasSourceMarkdown = Boolean(sourceMarkdown.trim())
  const bunReady = Boolean(environmentStatus?.bunAvailable)
  const preferencesInitialized = Boolean(environmentStatus?.preferencesInitialized)
  const referenceModeLabel =
    provider === 'grsai'
      ? environmentStatus?.uploadConfigured
        ? '角色参考图优先'
        : '仅角色描述'
      : provider === 'auto'
        ? environmentStatus?.uploadConfigured
          ? '自动判断（有上传时可走参考图）'
          : '自动判断（当前更可能走角色描述）'
        : '角色参考图优先'
  const referenceModeDescription =
    provider === 'grsai'
      ? environmentStatus?.uploadConfigured
        ? '生成图片时会先产出角色参考图，再上传成远程 URL，后续页面尽量基于参考图保持角色一致性。'
        : '当前未配置图床上传，GRSAI 会直接使用 prompts 里的角色描述，不会走远程角色参考图。'
      : provider === 'auto'
        ? environmentStatus?.uploadConfigured
          ? '系统会按当前 provider 能力自动选择：支持参考图时优先走角色参考图，不支持时回退为角色描述。'
          : '系统会按当前 provider 自动选择；由于未配置图床上传，当前更可能直接使用角色描述。'
        : '当前 provider 会优先生成角色参考图，再把参考图用于后续页面生成。'
  const workflowHint = !preferencesInitialized
    ? '先保存漫画偏好（EXTEND.md），这是 skill 工作流的阻塞前置步骤。'
    : !hasSourceMarkdown
    ? '先点“使用当前文章”或“打开 Markdown”，再创建漫画项目。'
    : !selectedProjectPath
      ? '源内容已就绪，下一步点击“创建漫画项目”。'
      : !bunReady
        ? '项目已创建；可继续执行分析、分镜、Prompts。生成图片和 PDF 需要先安装 bun。'
        : comicMessage || '项目已创建，可以按阶段继续执行漫画流程。'

  const storyboardReady = Boolean(projectDetail?.storyboardMarkdown)
  const promptsReady = Boolean(projectDetail?.promptFiles.length)
  const pagesReady = Boolean(projectDetail?.pages.some((page) => page.ready))
  const pdfReady = Boolean(projectDetail?.pdfPath)
  const workflowSteps = [
    { step: '1', title: 'Setup & Analyze', subtitle: '偏好 / 分析 / 现有项目检查', status: preferencesInitialized ? 'done' : preferences ? 'ready' : 'todo' },
    { step: '2', title: 'Style & Options', subtitle: '风格、语气、布局、语言', status: confirmationDone ? 'done' : hasSourceMarkdown ? 'ready' : 'todo' },
    { step: '3', title: 'Storyboard + Characters', subtitle: '生成分镜与角色', status: storyboardReady ? 'done' : selectedProjectPath ? 'ready' : 'todo' },
    { step: '4', title: 'Review Outline', subtitle: '审阅 storyboard / characters', status: reviewOutlineEnabled && storyboardReady ? 'review' : storyboardReady ? 'done' : 'todo' },
    { step: '5', title: 'Generate Prompts', subtitle: '生成 prompts/*.md', status: promptsReady ? 'done' : storyboardReady ? 'ready' : 'todo' },
    { step: '6', title: 'Review Prompts', subtitle: '审阅每页 prompt', status: reviewPromptsEnabled && promptsReady ? 'review' : promptsReady ? 'done' : 'todo' },
    { step: '7', title: 'Generate Images', subtitle: '参考图 / 并发出图', status: pagesReady ? 'done' : promptsReady ? 'ready' : 'todo' },
    { step: '8', title: 'Merge to PDF', subtitle: '生成最终 PDF', status: pdfReady ? 'done' : pagesReady ? 'ready' : 'todo' },
    { step: '9', title: 'Completion Report', subtitle: '查看完成状态与产物', status: pdfReady ? 'done' : 'todo' },
  ] as const

  const loadProjects = async () => {
    const result = await window.appApi.comic.listProjects()
    if (result.data) {
      setProjects(result.data)
      if (!selectedProjectPath && result.data[0]) {
        setSelectedProjectPath(result.data[0].projectPath)
      }
    }
  }

  const loadProjectDetail = async (projectPath: string) => {
    const result = await window.appApi.comic.getProjectDetail(projectPath)
    if (!result.success || !result.data) {
      setComicMessage(result.message)
      return
    }

    setSelectedProjectPath(projectPath)
    setProjectDetail(result.data)
    setSelectedPromptPath(result.data.promptFiles[0]?.path || '')
    setSelectedPageNumber(result.data.pages[0]?.pageNumber ?? null)
  }

  useEffect(() => {
    let active = true

    const bootstrap = async () => {
      const [envStatus, prefs, projectList, status] = await Promise.all([
        window.appApi.comic.getEnvironmentStatus(),
        window.appApi.comic.getPreferences(),
        window.appApi.comic.listProjects(),
        window.appApi.comic.getStatus(),
      ])

      if (!active) return

      setEnvironmentStatus(envStatus)
      setTaskStatus(status)
      if (prefs.data) {
        setPreferences(prefs.data)
        setArt(prefs.data.preferredArt === 'auto' ? 'ligne-claire' : prefs.data.preferredArt)
        setTone(prefs.data.preferredTone === 'auto' ? 'neutral' : prefs.data.preferredTone)
        setLayout(prefs.data.preferredLayout === 'auto' ? 'standard' : prefs.data.preferredLayout)
        setAspect(prefs.data.preferredAspect === 'auto' ? '3:4' : prefs.data.preferredAspect)
        setLanguage(prefs.data.language)
      }

      if (projectList.data) {
        setProjects(projectList.data)
        if (projectList.data[0]) {
          setSelectedProjectPath(projectList.data[0].projectPath)
        }
      }

      if (workspaceMarkdown.trim()) {
        setSourceMarkdown(workspaceMarkdown)
        setSourceTitle(workspaceTitle || extractTitle(workspaceMarkdown))
      }
    }

    void bootstrap()
    return () => {
      active = false
    }
  }, [workspaceMarkdown, workspaceTitle])

  useEffect(() => {
    if (!selectedProjectPath) return
    void loadProjectDetail(selectedProjectPath)
  }, [selectedProjectPath])

  useEffect(() => {
    selectedProjectPathRef.current = selectedProjectPath
  }, [selectedProjectPath])

  useEffect(() => {
    let active = true

    const poll = async () => {
      const status = await window.appApi.comic.getStatus()
      if (!active) return
      setTaskStatus(status)

      if (status.running && status.projectPath && status.projectPath === selectedProjectPathRef.current) {
        await loadProjectDetail(status.projectPath)
      }

      if (prevRunningRef.current && !status.running && status.projectPath) {
        await loadProjects()
        await loadProjectDetail(status.projectPath)
      }

      prevRunningRef.current = status.running
    }

    void poll()
    const timer = window.setInterval(() => void poll(), 1500)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    let active = true

    const loadLogs = async () => {
      const lines = await window.appApi.system.getRecentLogs()
      if (!active) return
      setComicLogs(lines.filter((line) => line.includes('[comic]')).slice(0, 80))
    }

    void loadLogs()
    const timer = window.setInterval(() => void loadLogs(), 1500)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  const useCurrentArticle = () => {
    setSourceMarkdown(workspaceMarkdown)
    setSourceTitle(workspaceTitle || extractTitle(workspaceMarkdown))
    setSourcePath('')
    setComicMessage('已导入当前工作区文章。')
  }

  const openSourceFile = async () => {
    const result = await window.appApi.system.chooseMarkdownFile()
    if (!result.success || !result.data) {
      setComicMessage(result.message)
      return
    }

    setSourcePath(result.data.path)
    setSourceMarkdown(result.data.content)
    setSourceTitle(extractTitle(result.data.content, getBaseName(result.data.path)))
    setComicMessage('已加载本地 Markdown。')
  }

  const persistPreferences = async () => {
    if (!preferences) return
    setBusyAction('preferences')
    const result = await window.appApi.comic.savePreferences(preferences)
    setBusyAction(null)
    setComicMessage(result.message)
    if (result.data) setPreferences(result.data)
  }

  const uploadCharacterReference = async () => {
    if (!selectedProjectPath) {
      setComicMessage('请先创建或选择一个漫画项目。')
      return
    }

    setBusyAction('reference')
    const picked = await window.appApi.system.chooseImageFile()
    if (!picked.success || !picked.data) {
      setBusyAction(null)
      setComicMessage(picked.message)
      return
    }

    const result = await window.appApi.comic.importCharacterReference({
      projectPath: selectedProjectPath,
      sourcePath: picked.data.path,
    })
    setBusyAction(null)
    setComicMessage(result.message)
    if (result.data) {
      setProjectDetail(result.data)
      setSelectedPageNumber(result.data.pages[0]?.pageNumber ?? null)
      await loadProjects()
    }
  }

  const createProject = async () => {
    if (!preferencesInitialized) {
      setComicMessage('请先保存漫画偏好，生成 EXTEND.md 后再创建项目。')
      return
    }

    if (!sourceMarkdown.trim()) {
      setComicMessage('当前没有可用的漫画源内容。')
      return
    }

    setBusyAction('create')
    const result = await window.appApi.comic.createProject({
      markdown: sourceMarkdown,
      title: sourceTitle || extractTitle(sourceMarkdown),
      sourcePath: sourcePath || undefined,
      provider,
      art,
      tone,
      layout,
      aspect,
      language,
    })
    setBusyAction(null)
    setComicMessage(result.message)
    if (result.data) {
      setSelectedProjectPath(result.data.projectPath)
      setProjectDetail(result.data)
      setSelectedPromptPath(result.data.promptFiles[0]?.path || '')
      setSelectedPageNumber(result.data.pages[0]?.pageNumber ?? null)
    }
    await loadProjects()
  }

  const confirmStyleOptions = () => {
    setConfirmationDone(true)
    setComicMessage(`确认 1 已完成：${art} / ${tone} / ${layout} / audience=${audience}`)
  }

  const runStage = async (stage: ComicStage) => {
    if (!preferencesInitialized) {
      setComicMessage('请先保存漫画偏好，生成 EXTEND.md 后再执行工作流。')
      return
    }

    if (!selectedProjectPath) {
      setComicMessage('请先创建或选择一个漫画项目。')
      return
    }

    if (!confirmationDone && (stage === 'storyboard' || stage === 'prompts' || stage === 'images' || stage === 'pdf')) {
      setComicMessage('请先完成 Step 2：确认风格与选项。')
      return
    }

    setBusyAction(stage)
    const result = await window.appApi.comic.runStage({
      projectPath: selectedProjectPath,
      stage,
      provider,
    })
    setBusyAction(null)
    setComicMessage(result.message)
    if (result.data) setTaskStatus(result.data)
    if (result.success) {
      await loadProjectDetail(selectedProjectPath)
      await loadProjects()
    }
  }

  const runPartialWorkflow = async (mode: 'storyboard-only' | 'prompts-only' | 'images-only') => {
    if (!selectedProjectPath) {
      setComicMessage('请先创建或选择一个漫画项目。')
      return
    }

    if (!confirmationDone && mode !== 'images-only') {
      setComicMessage('请先完成 Step 2：确认风格与选项。')
      return
    }

    setBusyAction(mode)
    try {
      if (mode === 'storyboard-only') {
        await runStage('analysis')
        await runStage('storyboard')
      } else if (mode === 'prompts-only') {
        await runStage('analysis')
        await runStage('storyboard')
        await runStage('prompts')
      } else {
        await runStage('images')
      }
    } finally {
      setBusyAction(null)
    }
  }

  const regenerateFailedPages = async () => {
    if (!selectedProjectPath || !taskStatus?.failedPages.length) return
    setBusyAction('retry')
    const result = await window.appApi.comic.regeneratePages({
      projectPath: selectedProjectPath,
      pages: taskStatus.failedPages,
      provider,
    })
    setBusyAction(null)
    setComicMessage(result.message)
    if (result.data) setTaskStatus(result.data)
  }

  const regeneratePage = async (pageNumber: number) => {
    if (!selectedProjectPath) return
    setBusyAction(`page-${pageNumber}`)
    const result = await window.appApi.comic.regeneratePages({
      projectPath: selectedProjectPath,
      pages: [pageNumber],
      provider,
    })
    setBusyAction(null)
    setComicMessage(result.message)
    if (result.data) setTaskStatus(result.data)
  }

  const mergePdf = async () => {
    if (!selectedProjectPath) return
    setBusyAction('pdf')
    const result = await window.appApi.comic.mergePdf({
      projectPath: selectedProjectPath,
    })
    setBusyAction(null)
    setComicMessage(result.message)
    if (result.data) setTaskStatus(result.data)
  }

  return (
    <ThreePanelLayout
      rightLabel="漫画项目"
      leftScrollable
      rightScrollable
      left={
        <div className="panel-stack">
          <div className="panel-header">
            <div>
              <h3>知识漫画</h3>
              <p>把当前文章拆成分析、分镜、页面 prompts，再生成漫画页和 PDF。</p>
            </div>
          </div>

          <div className="info-card">
            <div className="card-row">
              <strong>运行环境</strong>
              <button className="ghost-button tiny" onClick={onOpenConfig}>
                打开配置中心
              </button>
            </div>
            <div className="muted">{environmentStatus?.message || '正在检查漫画运行环境...'}</div>
            <div className="runtime-grid">
              <div className="runtime-card">
                <span>bun</span>
                <strong>{environmentStatus?.bunAvailable ? environmentStatus.bunVersion || '可用' : '未就绪'}</strong>
              </div>
              <div className="runtime-card">
                <span>image-gen</span>
                <strong>{environmentStatus?.imageGenAvailable ? '已检测到' : '未检测到'}</strong>
              </div>
              <div className="runtime-card">
                <span>可用 provider</span>
                <strong>{environmentStatus?.availableProviders.join(', ') || '暂无'}</strong>
              </div>
              <div className="runtime-card">
                <span>图床上传</span>
                <strong>{environmentStatus?.uploadConfigured ? '已配置' : '未配置'}</strong>
              </div>
            </div>
          </div>

          <div className="info-card">
            <div className="card-row">
              <strong>Skill 工作流</strong>
              <span className="muted">按 baoyu-comic 的 9 步流程组织</span>
            </div>
            <div className="comic-workflow-grid">
              {workflowSteps.map((item) => (
                <div className={`comic-workflow-step ${item.status}`} key={item.step}>
                  <div className="comic-workflow-step-top">
                    <span className="comic-workflow-index">Step {item.step}</span>
                    <span className="comic-workflow-badge">
                      {item.status === 'done' ? '已完成' : item.status === 'ready' ? '可执行' : item.status === 'review' ? '待审阅' : '待开始'}
                    </span>
                  </div>
                  <strong>{item.title}</strong>
                  <span>{item.subtitle}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="info-card">
            <div className="card-row">
              <strong>Partial Workflow</strong>
              <span className="muted">对应 skill 的 partial-workflows.md</span>
            </div>
            <div className="comic-partial-grid">
              <div className="theme-note">
                <strong>storyboard-only</strong>
                <span>创建项目后执行到「生成分镜与角色」为止。</span>
              </div>
              <div className="theme-note">
                <strong>prompts-only</strong>
                <span>继续执行到「生成 Prompts」，不出图。</span>
              </div>
              <div className="theme-note">
                <strong>images-only</strong>
                <span>基于现有 prompts 和角色参考图直接出图。</span>
              </div>
              <div className="theme-note">
                <strong>regenerate N</strong>
                <span>对指定页面重生，当前界面右侧已有页级重生入口。</span>
              </div>
            </div>
          </div>

          <div className="info-card">
            <div className="card-row">
              <strong>Step 2: 确认风格与选项</strong>
              <button className="primary-button" disabled={!hasSourceMarkdown} onClick={confirmStyleOptions}>
                {confirmationDone ? '已确认' : '确认当前设置'}
              </button>
            </div>
            <div className="field-group">
              <label>
                <span>目标受众</span>
                <select value={audience} onChange={(event) => setAudience(event.target.value as ComicAudience)}>
                  {AUDIENCE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>大纲审阅</span>
                <select value={reviewOutlineEnabled ? 'yes' : 'no'} onChange={(event) => setReviewOutlineEnabled(event.target.value === 'yes')}>
                  <option value="yes">Yes, let me review</option>
                  <option value="no">No, generate directly</option>
                </select>
              </label>
              <label>
                <span>Prompts 审阅</span>
                <select value={reviewPromptsEnabled ? 'yes' : 'no'} onChange={(event) => setReviewPromptsEnabled(event.target.value === 'yes')}>
                  <option value="yes">Yes, review prompts</option>
                  <option value="no">No, skip prompt review</option>
                </select>
              </label>
            </div>
            <div className="comic-inline-status">
              {confirmationDone
                ? `已确认：audience=${audience}，outline review=${reviewOutlineEnabled ? 'on' : 'off'}，prompt review=${reviewPromptsEnabled ? 'on' : 'off'}`
                : '当前前端已补上 skill 的确认步骤。先确认这些设置，再进入 storyboard / prompts / images。'}
            </div>
          </div>

          <div className="field-group">
            <label>
              <span>源标题</span>
              <input value={sourceTitle} onChange={(event) => setSourceTitle(event.target.value)} />
            </label>
            <label>
              <span>漫画 provider</span>
              <select value={provider} onChange={(event) => setProvider(event.target.value as ImageProvider)}>
                {PROVIDER_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>画风</span>
              <select value={art} onChange={(event) => setArt(event.target.value as ComicArtStyle)}>
                {ART_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>基调</span>
              <select value={tone} onChange={(event) => setTone(event.target.value as ComicTone)}>
                {TONE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>布局</span>
              <select value={layout} onChange={(event) => setLayout(event.target.value as ComicLayout)}>
                {LAYOUT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>比例</span>
              <select value={aspect} onChange={(event) => setAspect(event.target.value as ComicAspectRatio)}>
                {ASPECT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>语言</span>
              <select value={language} onChange={(event) => setLanguage(event.target.value as ComicLanguage)}>
                {LANGUAGE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>源内容</span>
              <textarea
                rows={8}
                value={sourceMarkdown}
                onChange={(event) => setSourceMarkdown(event.target.value)}
                placeholder="可从当前文章导入，或打开本地 Markdown。"
              />
            </label>
          </div>

          <div className="inline-actions">
            <button className="ghost-button" onClick={useCurrentArticle}>
              使用当前文章
            </button>
            <button className="ghost-button" onClick={() => void openSourceFile()}>
              打开 Markdown
            </button>
            <button className="primary-button accent" disabled={!preferencesInitialized || busyAction === 'create'} onClick={() => void createProject()}>
              {busyAction === 'create' ? '创建中...' : '创建漫画项目'}
            </button>
          </div>

          <div className="status-inline comic-inline-status">{workflowHint}</div>

          <div className="info-card">
            <div className="card-row">
              <strong>角色一致性模式</strong>
              <span className="status-inline">{referenceModeLabel}</span>
            </div>
            <div className="comic-inline-status">{referenceModeDescription}</div>
            <div className="inline-actions">
              <button
                className="ghost-button"
                disabled={!selectedProjectPath || busyAction === 'reference'}
                onClick={() => void uploadCharacterReference()}
              >
                {busyAction === 'reference' ? '上传中...' : '上传角色参考图'}
              </button>
            </div>
            {projectDetail?.characterReferencePath ? (
              <div className="cover-preview-card">
                <img src={toPreviewImageSrc(projectDetail.characterReferencePath)} alt="角色参考图" />
              </div>
            ) : null}
          </div>

          <div className="info-card">
            <div className="card-row">
              <strong>阶段日志</strong>
              <span className="muted">最近 80 条 comic 日志</span>
            </div>
            <div className="comic-log-panel">
              {comicLogs.length ? comicLogs.map((line) => <div key={line}>{line}</div>) : <div className="muted">当前还没有漫画阶段日志。</div>}
            </div>
          </div>

          <div className="info-card">
            <div className="card-row">
              <strong>漫画偏好</strong>
              <button className="ghost-button tiny" disabled={busyAction === 'preferences'} onClick={() => void persistPreferences()}>
                {busyAction === 'preferences' ? '保存中...' : '保存偏好'}
              </button>
            </div>
            {!preferencesInitialized ? (
              <div className="comic-inline-status">
                当前还没有初始化 EXTEND.md。按 skill 规则，这一步是阻塞前置步骤：先保存偏好，再创建项目和执行后续阶段。
              </div>
            ) : null}
            {preferences ? (
              <div className="field-group">
                <label>
                  <span>默认语言</span>
                  <select
                    value={preferences.language}
                    onChange={(event) =>
                      setPreferences((current) =>
                        current
                          ? {
                              ...current,
                              language: event.target.value as ComicLanguage,
                            }
                          : current
                      )
                    }
                  >
                    {LANGUAGE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>水印文字</span>
                  <input
                    value={preferences.watermarkContent}
                    onChange={(event) =>
                      setPreferences((current) =>
                        current
                          ? {
                              ...current,
                              watermarkContent: event.target.value,
                            }
                          : current
                      )
                    }
                  />
                </label>
              </div>
            ) : (
              <div className="muted">正在读取漫画偏好...</div>
            )}
          </div>

          <div className="info-card">
            <strong>阶段执行</strong>
            <div className="comic-stage-actions">
              <button className="ghost-button" disabled={!selectedProjectPath || taskStatus?.running || busyAction === 'analysis'} onClick={() => void runStage('analysis')}>
                分析
              </button>
              <button className="ghost-button" disabled={!selectedProjectPath || taskStatus?.running || busyAction === 'storyboard'} onClick={() => void runStage('storyboard')}>
                生成分镜与角色
              </button>
              <button className="ghost-button" disabled={!selectedProjectPath || taskStatus?.running || busyAction === 'prompts'} onClick={() => void runStage('prompts')}>
                生成 Prompts
              </button>
              <button className="primary-button" disabled={!selectedProjectPath || !bunReady || taskStatus?.running || busyAction === 'images'} onClick={() => void runStage('images')}>
                生成图片
              </button>
              <button className="primary-button accent" disabled={!selectedProjectPath || !bunReady || taskStatus?.running || busyAction === 'pdf'} onClick={() => void mergePdf()}>
                生成 PDF
              </button>
            </div>
            <div className="comic-stage-actions">
              <button className="ghost-button" disabled={!selectedProjectPath || Boolean(taskStatus?.running) || busyAction === 'storyboard-only'} onClick={() => void runPartialWorkflow('storyboard-only')}>
                storyboard-only
              </button>
              <button className="ghost-button" disabled={!selectedProjectPath || Boolean(taskStatus?.running) || busyAction === 'prompts-only'} onClick={() => void runPartialWorkflow('prompts-only')}>
                prompts-only
              </button>
              <button className="ghost-button" disabled={!selectedProjectPath || Boolean(taskStatus?.running) || busyAction === 'images-only'} onClick={() => void runPartialWorkflow('images-only')}>
                images-only
              </button>
            </div>
          </div>

          <div className="status-inline">{comicMessage || '先创建项目，再按阶段执行漫画流程。'}</div>
        </div>
      }
      center={
        <div className="panel-stack">
          <div className="panel-header">
            <div>
              <h3>中间文件与结果预览</h3>
              <p>可以查看分析、分镜、角色设定、页面 prompts、漫画页和 PDF 输出状态。</p>
            </div>
          </div>

          <div className="theme-pills">
            {[
              ['analysis', '分析'],
              ['storyboard', '分镜'],
              ['characters', '角色'],
              ['prompts', 'Prompts'],
              ['pages', '页面'],
            ].map(([value, label]) => (
              <button
                key={value}
                className={previewTab === value ? 'theme-pill cloud active' : 'theme-pill cloud'}
                onClick={() => setPreviewTab(value as ComicPreviewTab)}
              >
                {label}
              </button>
            ))}
          </div>

          {previewTab === 'analysis' ? (
            <div className="result-editor">
              {projectDetail?.analysisMarkdown ? (
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{projectDetail.analysisMarkdown}</ReactMarkdown>
              ) : (
                <div className="muted">analysis.md 生成后会显示在这里。</div>
              )}
            </div>
          ) : null}

          {previewTab === 'storyboard' ? (
            <div className="result-editor">
              {projectDetail?.storyboardMarkdown ? (
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{projectDetail.storyboardMarkdown}</ReactMarkdown>
              ) : (
                <div className="muted">storyboard.md 生成后会显示在这里。</div>
              )}
            </div>
          ) : null}

          {previewTab === 'characters' ? (
            <div className="panel-stack">
              <div className="result-editor">
                {projectDetail?.charactersMarkdown ? (
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{projectDetail.charactersMarkdown}</ReactMarkdown>
                ) : (
                  <div className="muted">characters.md 生成后会显示在这里。</div>
                )}
              </div>
              {projectDetail?.characterReferencePath ? (
                <div className="cover-preview-card">
                  <img src={toPreviewImageSrc(projectDetail.characterReferencePath)} alt="角色参考图" />
                </div>
              ) : null}
            </div>
          ) : null}

          {previewTab === 'prompts' ? (
            <div className="article-two-column">
              <div className="list-panel grow">
                <div className="list-heading">Prompt 文件</div>
                {projectDetail?.promptFiles.length ? (
                  projectDetail.promptFiles.map((promptFile) => (
                    <button
                      className="list-item article"
                      key={promptFile.path}
                      onClick={() => setSelectedPromptPath(promptFile.path)}
                    >
                      <div>
                        <strong>{promptFile.name}</strong>
                        <span>页码 {promptFile.pageNumber}</span>
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="muted">Prompts 生成后会列在这里。</div>
                )}
              </div>
              <div className="detail-panel">
                {selectedPrompt ? (
                  <>
                    <div className="detail-header">
                      <h4>{selectedPrompt.name}</h4>
                    </div>
                    <div className="result-editor">
                      <pre>{selectedPrompt.content}</pre>
                    </div>
                  </>
                ) : (
                  <div className="muted">请选择一个 prompt 文件。</div>
                )}
              </div>
            </div>
          ) : null}

          {previewTab === 'pages' ? (
            <div className="article-two-column">
              <div className="list-panel grow">
                <div className="list-heading">漫画页面</div>
                {projectDetail?.pages.length ? (
                  projectDetail.pages.map((page) => (
                    <div className="list-item static" key={page.promptPath}>
                      <button className="unstyled-button" onClick={() => setSelectedPageNumber(page.pageNumber)}>
                        <div>
                          <strong>{page.title}</strong>
                          <span>{page.ready ? '已生成图片' : '等待生成'}</span>
                        </div>
                      </button>
                      <button
                        className="ghost-button tiny"
                        disabled={Boolean(taskStatus?.running) || busyAction === `page-${page.pageNumber}`}
                        onClick={() => void regeneratePage(page.pageNumber)}
                      >
                        {busyAction === `page-${page.pageNumber}` ? '重生中...' : '重生'}
                      </button>
                    </div>
                  ))
                ) : (
                  <div className="muted">页面图片生成后会列在这里。</div>
                )}
              </div>
              <div className="detail-panel">
                {selectedPage ? (
                  <>
                    <div className="detail-header">
                      <h4>{selectedPage.title}</h4>
                    </div>
                    {selectedPage.ready ? (
                      <div className="cover-preview-card">
                        <img src={toPreviewImageSrc(selectedPage.imagePath)} alt={selectedPage.title} />
                      </div>
                    ) : (
                      <div className="muted">当前页面还没有图片。</div>
                    )}
                    <div className="result-editor">
                      <pre>{selectedPage.promptContent}</pre>
                    </div>
                  </>
                ) : (
                  <div className="muted">请选择一页查看预览。</div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      }
      right={
        <div className="panel-stack">
          <div className="panel-header">
            <div>
              <h3>漫画项目</h3>
              <p>查看当前运行状态，选择已有项目，并处理失败页。</p>
            </div>
          </div>

          <div className="service-card">
            <strong>当前任务状态</strong>
            <div className="runtime-grid">
              <div className="runtime-card">
                <span>阶段</span>
                <strong>{taskStatus?.stage || '空闲'}</strong>
              </div>
              <div className="runtime-card">
                <span>Provider</span>
                <strong>{taskStatus?.provider || provider}</strong>
              </div>
              <div className="runtime-card">
                <span>页进度</span>
                <strong>{taskStatus ? `${taskStatus.completedPages}/${taskStatus.totalPages}` : '0/0'}</strong>
              </div>
              <div className="runtime-card">
                <span>失败页</span>
                <strong>{taskStatus?.failedPages.length || 0}</strong>
              </div>
              <div className="runtime-card">
                <span>并发数</span>
                <strong>{taskStatus?.concurrency || 0}</strong>
              </div>
            </div>
            <div className="muted">{taskStatus?.message || '当前没有运行中的漫画任务。'}</div>
            <button
              className="ghost-button"
              disabled={!taskStatus?.failedPages.length || Boolean(taskStatus.running) || busyAction === 'retry'}
              onClick={() => void regenerateFailedPages()}
            >
              {busyAction === 'retry' ? '重试中...' : '重试失败页'}
            </button>
          </div>

          <div className="list-panel">
            <div className="list-heading">已有项目</div>
            {projects.length ? (
              projects.map((project) => (
                <button
                  className="list-item article"
                  key={project.projectPath}
                  onClick={() => void loadProjectDetail(project.projectPath)}
                >
                  <div>
                    <strong>{project.title}</strong>
                    <span>{project.stage} · {project.pageCount} 页</span>
                  </div>
                </button>
              ))
            ) : (
              <div className="muted">当前还没有漫画项目。</div>
            )}
          </div>

          <div className="service-card">
            <strong>当前项目</strong>
            {projectDetail ? (
              <>
                <div className="muted">
                  {projectDetail.title} · {projectDetail.art} / {projectDetail.tone} / {projectDetail.layout} / {projectDetail.aspect}
                </div>
                <div className="muted">语言：{detectLanguageLabel(projectDetail.language)}</div>
                <div className="muted">{projectDetail.projectPath}</div>
                <button className="primary-button" disabled={!selectedProjectPath || taskStatus?.running || busyAction === 'pdf'} onClick={() => void mergePdf()}>
                  {busyAction === 'pdf' ? '生成中...' : '重新生成 PDF'}
                </button>
              </>
            ) : (
              <div className="muted">请选择一个漫画项目。</div>
            )}
          </div>
        </div>
      }
    />
  )
}
