export type AppConfigSection = 'publisher' | 'watch' | 'image' | 'runtime'

export interface ThemeInfo {
  id: string
  name: string
}

export interface EnvFieldState {
  key: string
  value: string
  configured: boolean
}

export interface ConfigSnapshot {
  publisher: Record<string, EnvFieldState>
  watch: Record<string, EnvFieldState>
  image: Record<string, EnvFieldState>
  runtime: {
    publisherEnvPath: string
    watchEnvPath: string
    imageEnvPath: string
    comicPreferencesPath: string
    comicOutputRoot: string
    pythonFound: boolean
    pythonCommand?: string
    pythonVersion?: string
    pythonOk: boolean
    uvFound: boolean
    venvAvailable: boolean
    installHint: string
    rootDir: string
  }
}

export interface WorkspaceState {
  markdown: string
  title: string
  author: string
  cover: string
  sourceUrl: string
  themeId: string
  previewThemeTab: PreviewThemeTab
  previewThemeKey: string
  previewCustomization: PreviewCustomization
  lastPreviewHtml: string
  activeTab: WorkspaceTab
}

export type WorkspaceTab = 'publisher' | 'fetcher' | 'watch' | 'comic'
export type PreviewThemeTab = 'system' | 'my'

export type ImageProvider = 'auto' | 'grsai' | 'google' | 'openai' | 'dashscope'
export type ComicStage = 'analysis' | 'storyboard' | 'prompts' | 'images' | 'pdf'
export type ComicArtStyle = 'ligne-claire' | 'manga' | 'realistic' | 'ink-brush' | 'chalk'
export type ComicTone = 'neutral' | 'warm' | 'dramatic' | 'romantic' | 'energetic' | 'vintage' | 'action'
export type ComicLayout = 'standard' | 'cinematic' | 'dense' | 'splash' | 'mixed' | 'webtoon'
export type ComicAspectRatio = '3:4' | '4:3' | '16:9'
export type ComicLanguage = 'auto' | 'zh' | 'en' | 'ja'
export type ComicWatermarkPosition = 'bottom-right' | 'bottom-left' | 'bottom-center' | 'top-right'

export interface ComicPreferences {
  watermarkEnabled: boolean
  watermarkContent: string
  watermarkPosition: ComicWatermarkPosition
  preferredArt: ComicArtStyle | 'auto'
  preferredTone: ComicTone | 'auto'
  preferredLayout: ComicLayout | 'auto'
  preferredAspect: ComicAspectRatio | 'auto'
  language: ComicLanguage
}

export interface ComicEnvironmentStatus {
  skillReady: boolean
  bunAvailable: boolean
  bunVersion?: string
  imageGenAvailable: boolean
  preferencesInitialized: boolean
  comicSkillPath: string
  imageGenSkillPath: string
  imageEnvPath: string
  preferencesPath: string
  comicOutputRoot: string
  uploadConfigured: boolean
  availableProviders: Exclude<ImageProvider, 'auto'>[]
  message: string
}

export interface ComicPromptFile {
  name: string
  path: string
  content: string
  pageNumber: number
}

export interface ComicPageItem {
  pageNumber: number
  title: string
  imagePath: string
  promptPath: string
  promptContent: string
  ready: boolean
}

export interface ComicProjectSummary {
  projectPath: string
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
  updatedAt: string
  pdfPath?: string
  coverPath?: string
}

export interface ComicProjectDetail extends ComicProjectSummary {
  sourcePath: string
  sourceMarkdown: string
  analysisMarkdown: string
  storyboardMarkdown: string
  charactersMarkdown: string
  promptFiles: ComicPromptFile[]
  pages: ComicPageItem[]
  characterReferencePath?: string
  characterReferenceUrl?: string
}

export interface ComicTaskStatus {
  running: boolean
  stage: ComicStage | null
  projectPath?: string
  provider: ImageProvider
  concurrency: number
  totalPages: number
  completedPages: number
  successCount: number
  failureCount: number
  currentPage: number | null
  currentTitle: string
  failedPages: number[]
  message: string
}

export interface PreviewCustomization {
  headingFontSize: number
  headingColor: string
  subheadingFontSize: number
  subheadingRadius: number
  subheadingBackground: string
  subheadingTextColor: string
  textColor: string
  fontSize: number
  paragraphSpacing: number
  contentBackground: string
  contentRadius: number
  outerBackground: string
  outerPadding: number
  outerRadius: number
}

export interface RenderPreviewResult {
  success: boolean
  html?: string
  fallbackReason?: string
  error?: string
}

export interface PublishCheckResult {
  success: boolean
  ip?: string
  message: string
  title: string
  author: string
  cover: string
}

export interface PublishDraftResult {
  success: boolean
  message: string
  mediaId?: string
  title?: string
  raw?: unknown
}

export interface PythonEnvStatus {
  python_found: boolean
  python_cmd: string | null
  python_version: string | null
  python_ok: boolean
  uv_found: boolean
  venv_available: boolean
  install_hint: string
}

export interface FetchedArticle {
  title: string
  coverUrl: string
  markdown: string
  sourceUrl: string
}

export type IllustrationMode = 'basic' | 'advanced'
export type IllustrationProvider = 'none' | 'grsai' | 'gemini'
export type IllustrationTaskTarget = 'article' | 'cover'
export type CoverStylePreset =
  | 'auto'
  | 'elegant'
  | 'blueprint'
  | 'chalkboard'
  | 'dark-atmospheric'
  | 'editorial-infographic'
  | 'fantasy-animation'
  | 'flat-doodle'
  | 'intuition-machine'
  | 'minimal'
  | 'nature'
  | 'notion'
  | 'pixel-art'
  | 'playful'
  | 'retro'
  | 'sketch-notes'
  | 'vector-illustration'
  | 'vintage'
  | 'warm'
  | 'warm-flat'
  | 'watercolor'
export type BasicIllustrationStyle = 'sketch' | 'blueprint'
export type IllustrationSectionMode = 'h2-only' | 'h2-h3'
export type IllustrationDensity = 'minimal' | 'balanced' | 'per-section' | 'rich'
export type IllustrationAspectRatio = '1:1' | '16:9' | '9:16' | '4:3' | '3:4' | '3:2' | '2:3' | '5:4' | '4:5' | '21:9'
export type AdvancedIllustrationType =
  | 'auto'
  | 'infographic'
  | 'scene'
  | 'flowchart'
  | 'comparison'
  | 'framework'
  | 'timeline'
  | 'mixed'
export type AdvancedIllustrationStyle =
  | 'auto'
  | 'vector'
  | 'minimal-flat'
  | 'sci-fi'
  | 'hand-drawn'
  | 'editorial'
  | 'scene'
  | 'vector-illustration'
  | 'notion'
  | 'warm'
  | 'minimal'
  | 'blueprint'
  | 'watercolor'
  | 'elegant'
  | 'scientific'

export interface IllustrationAdvancedSettings {
  type: AdvancedIllustrationType
  density: IllustrationDensity
  style: AdvancedIllustrationStyle
}

export interface IllustrationPromptItem {
  index: number
  title: string
  filename: string
  diagramType: string
  promptFile?: string
  type?: string
  style?: string
  prompt: string
  outputPath: string
  markdownImagePath: string
  ok: boolean
}

export interface IllustrationGenerationResult {
  index: number
  title: string
  file: string
  ok: boolean
  bytes: number
  markdownImagePath: string
}

export interface IllustrationGalleryImage {
  index: number
  title: string
  file: string
  ok: boolean
  bytes: number
  markdownImagePath: string
}

export interface IllustrationGallery {
  folderName: string
  folderPath: string
  articleTitle: string
  planPath?: string
  promptsPath?: string
  resultsPath?: string
  images: IllustrationGalleryImage[]
}

export interface IllustrationTaskStatus {
  running: boolean
  provider: IllustrationProvider
  mode: IllustrationMode
  style: string
  type: string
  density: IllustrationDensity
  concurrency: number
  sectionMode: IllustrationSectionMode
  aspectRatio: IllustrationAspectRatio
  maxImages: number | null
  total: number
  completed: number
  successCount: number
  failureCount: number
  currentTitle: string
  failedTitles: string[]
  message: string
  outputDir?: string
  updatedMarkdown?: string
}

export interface OperationResult<T = unknown> {
  success: boolean
  message: string
  data?: T
  error?: string
}

export interface WatchServiceStatus {
  success: boolean
  running: boolean
  managedByApp: boolean
  healthy: boolean
  baseUrl: string
  message: string
  logs: string[]
}

export interface WatchLoginStatus {
  authenticated: boolean
  loggedIn: boolean
  account: string
  nickname?: string
  fakeid?: string
  expireTime?: number
  isExpired?: boolean
  status: string
}

export interface WatchSearchAccount {
  fakeid: string
  nickname: string
  alias: string
  round_head_img: string
  service_type?: number
}

export interface WatchSubscription {
  fakeid: string
  nickname: string
  alias: string
  head_img: string
  created_at: number
  last_poll: number
  article_count: number
  rss_url: string
}

export interface WatchArticleListItem {
  aid: string
  title: string
  link: string
  update_time: number
  create_time: number
  digest?: string
  cover?: string
  author?: string
}

export interface WatchArticleDetail {
  title: string
  content: string
  plain_content: string
  images: string[]
  author: string
  publish_time: number
  publish_time_str?: string
}

export interface WatchPollStatus {
  running: boolean
  poll_interval: number
  subscription_count: number
}

export interface WatchScanStatus {
  success: boolean
  statusCode?: number
  nickname?: string
  message: string
  raw?: unknown
}

export interface AppApi {
  system: {
    getWorkspaceState: () => Promise<WorkspaceState>
    saveWorkspaceState: (state: WorkspaceState) => Promise<void>
    chooseMarkdownFile: () => Promise<OperationResult<{ path: string; content: string }>>
    chooseImageFile: () => Promise<OperationResult<{ path: string }>>
    saveMarkdownFile: (payload: { suggestedName: string; content: string }) => Promise<OperationResult<{ path: string }>>
    copyRichContent: (payload: { html: string; text: string }) => Promise<OperationResult>
    openExternal: (url: string) => Promise<void>
    getRecentLogs: () => Promise<string[]>
  }
  config: {
    getSnapshot: () => Promise<ConfigSnapshot>
    saveSection: (
      section: AppConfigSection,
      values: Record<string, string>
    ) => Promise<OperationResult<ConfigSnapshot>>
  }
  fetcher: {
    getEnvironmentStatus: () => Promise<PythonEnvStatus>
    fetchArticle: (payload: { url: string; maxChars: number }) => Promise<OperationResult<FetchedArticle>>
  }
  illustration: {
    startTask: (payload: {
      markdown: string
      title?: string
      mode?: IllustrationMode
      style?: BasicIllustrationStyle
      provider?: 'auto' | 'grsai' | 'gemini'
      target?: IllustrationTaskTarget
      coverStylePreset?: CoverStylePreset
      sectionMode?: IllustrationSectionMode
      aspectRatio?: IllustrationAspectRatio
      maxImages?: number | null
      advanced?: IllustrationAdvancedSettings
    }) => Promise<OperationResult<IllustrationTaskStatus>>
    getStatus: () => Promise<IllustrationTaskStatus>
    retryFailed: () => Promise<OperationResult<IllustrationTaskStatus>>
    listGallery: (payload: { title?: string; markdown: string }) => Promise<OperationResult<IllustrationGallery[]>>
    syncGalleryToMarkdown: (payload: {
      markdown: string
      folderPath: string
    }) => Promise<OperationResult<{ updatedMarkdown: string; gallery?: IllustrationGallery }>>
  }
  publisher: {
    renderPreview: (payload: { markdown: string; themeId?: string }) => Promise<RenderPreviewResult>
    syncThemes: (payload?: { account?: string }) => Promise<OperationResult<ThemeInfo[]>>
    checkIpAndMeta: (payload: {
      markdown: string
      title?: string
      author?: string
      cover?: string
    }) => Promise<PublishCheckResult>
    publishDraft: (payload: {
      markdown: string
      title?: string
      author?: string
      cover?: string
      html?: string
      previewThemeKey?: string
      previewCustomization?: PreviewCustomization
    }) => Promise<PublishDraftResult>
  }
  watch: {
    startService: () => Promise<WatchServiceStatus>
    stopService: () => Promise<WatchServiceStatus>
    getServiceStatus: () => Promise<WatchServiceStatus>
    getLoginStatus: () => Promise<OperationResult<WatchLoginStatus>>
    startLoginSession: () => Promise<OperationResult<{ sessionId: string }>>
    getLoginQrCode: () => Promise<OperationResult<{ dataUrl: string }>>
    checkLoginScan: () => Promise<WatchScanStatus>
    completeLogin: () => Promise<OperationResult<{ nickname?: string; fakeid?: string }>>
    searchAccounts: (query: string) => Promise<OperationResult<WatchSearchAccount[]>>
    listSubscriptions: () => Promise<OperationResult<WatchSubscription[]>>
    addSubscription: (payload: WatchSearchAccount) => Promise<OperationResult>
    removeSubscription: (fakeid: string) => Promise<OperationResult>
    listArticles: (payload: {
      fakeid: string
      keyword?: string
      begin?: number
      count?: number
    }) => Promise<OperationResult<{ items: WatchArticleListItem[]; total: number }>>
    getArticleDetail: (url: string) => Promise<OperationResult<WatchArticleDetail>>
    triggerPoll: () => Promise<OperationResult<{ summary: string }>>
    getPollerStatus: () => Promise<OperationResult<WatchPollStatus>>
    exportSubscriptions: (format: 'csv' | 'opml') => Promise<OperationResult<{ path: string }>>
  }
  comic: {
    getEnvironmentStatus: () => Promise<ComicEnvironmentStatus>
    getPreferences: () => Promise<OperationResult<ComicPreferences>>
    savePreferences: (payload: ComicPreferences) => Promise<OperationResult<ComicPreferences>>
    createProject: (payload: {
      markdown: string
      title?: string
      sourcePath?: string
      provider?: ImageProvider
      art: ComicArtStyle
      tone: ComicTone
      layout: ComicLayout
      aspect: ComicAspectRatio
      language: ComicLanguage
    }) => Promise<OperationResult<ComicProjectDetail>>
    runStage: (payload: {
      projectPath: string
      stage: ComicStage
      provider?: ImageProvider
    }) => Promise<OperationResult<ComicTaskStatus>>
    getStatus: () => Promise<ComicTaskStatus>
    listProjects: () => Promise<OperationResult<ComicProjectSummary[]>>
    getProjectDetail: (projectPath: string) => Promise<OperationResult<ComicProjectDetail>>
    importCharacterReference: (payload: {
      projectPath: string
      sourcePath: string
    }) => Promise<OperationResult<ComicProjectDetail>>
    regeneratePages: (payload: {
      projectPath: string
      pages: number[]
      provider?: ImageProvider
    }) => Promise<OperationResult<ComicTaskStatus>>
    mergePdf: (payload: { projectPath: string }) => Promise<OperationResult<ComicTaskStatus>>
  }
}

declare global {
  interface Window {
    appApi: AppApi
  }
}
