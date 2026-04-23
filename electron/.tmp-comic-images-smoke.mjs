var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// electron/utils/app-paths.ts
import { app } from "electron";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
function getSkillPaths() {
  const workspaceSkillsRoot = join(rootDir, "skills");
  const skillsRoot = join(workspaceSkillsRoot, "agent-skills");
  const localSkillConfigRoot = join(rootDir, ".baoyu-skills");
  const publisherDir = join(skillsRoot, "md-to-wechat");
  const watchServiceDir = join(skillsRoot, "wechat-watch", "services", "wechat-download-api");
  const fetcherDir = join(skillsRoot, "scrapling-article-fetch");
  const illustrationDir = join(workspaceSkillsRoot, "article-batch-illustration");
  const imageGenDir = join(workspaceSkillsRoot, "baoyu-image-gen");
  const comicSkillDir = join(workspaceSkillsRoot, "baoyu-comic");
  const comicOutputRoot = join(rootDir, "comic");
  return {
    workspaceSkillsRoot,
    skillsRoot,
    localSkillConfigRoot,
    publisherDir,
    publisherEnvPath: join(publisherDir, ".env"),
    publisherScriptPath: join(publisherDir, "scripts", "publish.cjs"),
    publisherThemesScriptPath: join(publisherDir, "scripts", "list_themes.cjs"),
    fetcherDir,
    fetcherEnvCheckPath: join(fetcherDir, "scripts", "check_python_env.py"),
    fetcherScriptPath: join(fetcherDir, "scripts", "scrapling_fetch.py"),
    watchServiceDir,
    watchEnvPath: join(watchServiceDir, ".env"),
    watchRequirementsPath: join(watchServiceDir, "requirements.txt"),
    watchAppPath: join(watchServiceDir, "app.py"),
    watchSummaryScriptPath: join(skillsRoot, "wechat-watch", "scripts", "check_articles.py"),
    illustrationDir,
    illustrationScriptPath: join(illustrationDir, "scripts", "generate_image.py"),
    illustrationStyleGuidePath: join(illustrationDir, "references", "style-guide.md"),
    illustrationOutputRoot: join(illustrationDir, "output"),
    imageEnvPath: join(localSkillConfigRoot, ".env"),
    imageGenDir,
    imageGenScriptPath: join(imageGenDir, "scripts", "main.ts"),
    comicSkillDir,
    comicMergePdfScriptPath: join(comicSkillDir, "scripts", "merge-to-pdf.ts"),
    comicPreferencesPath: join(localSkillConfigRoot, "baoyu-comic", "EXTEND.md"),
    comicOutputRoot
  };
}
var currentDir, rootDir;
var init_app_paths = __esm({
  "electron/utils/app-paths.ts"() {
    "use strict";
    currentDir = dirname(fileURLToPath(import.meta.url));
    rootDir = resolve(currentDir, "..");
  }
});

// electron/utils/command.ts
import { spawn } from "node:child_process";
function runCommand(command, args, options = {}) {
  return new Promise((resolve2, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: {
        ...process.env,
        ...options.env
      },
      windowsHide: true,
      shell: options.shell ?? false
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (exitCode) => {
      resolve2({
        stdout,
        stderr,
        exitCode: exitCode ?? 0
      });
    });
  });
}
var init_command = __esm({
  "electron/utils/command.ts"() {
    "use strict";
  }
});

// electron/utils/env-files.ts
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
async function readEnvFile(filePath) {
  if (!existsSync(filePath)) {
    return {
      raw: "",
      values: {}
    };
  }
  const raw = await readFile(filePath, "utf-8");
  const values = {};
  for (const line of raw.split(/\r?\n/)) {
    const match = line.match(/^\s*([^#=\s][^=]*?)\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    values[match[1]] = match[2];
  }
  return { raw, values };
}
async function readMergedEnvFiles(filePaths) {
  const merged = {};
  for (const filePath of filePaths) {
    const { values } = await readEnvFile(filePath);
    Object.assign(merged, values);
  }
  return merged;
}
var init_env_files = __esm({
  "electron/utils/env-files.ts"() {
    "use strict";
  }
});

// electron/utils/logger.ts
function pushLog(scope, message) {
  const line = `[${(/* @__PURE__ */ new Date()).toLocaleTimeString("zh-CN", { hour12: false })}] [${scope}] ${message}`;
  logs.unshift(line);
  if (logs.length > MAX_LOGS) {
    logs.length = MAX_LOGS;
  }
  console.log(line);
}
var MAX_LOGS, logs;
var init_logger = __esm({
  "electron/utils/logger.ts"() {
    "use strict";
    MAX_LOGS = 300;
    logs = [];
  }
});

// electron/services/comic-service.ts
var comic_service_exports = {};
__export(comic_service_exports, {
  createComicProject: () => createComicProject,
  getComicEnvironmentStatus: () => getComicEnvironmentStatus,
  getComicPreferences: () => getComicPreferences,
  getComicProjectDetail: () => getComicProjectDetail,
  getComicTaskStatus: () => getComicTaskStatus,
  listComicProjects: () => listComicProjects,
  mergeComicProjectPdf: () => mergeComicProjectPdf,
  regenerateComicPages: () => regenerateComicPages,
  runComicStage: () => runComicStage,
  saveComicPreferences: () => saveComicPreferences
});
import { existsSync as existsSync2 } from "node:fs";
import { mkdir as mkdir2, readdir, readFile as readFile2, stat, writeFile as writeFile2 } from "node:fs/promises";
import { basename, join as join2 } from "node:path";
import { homedir } from "node:os";
function createInitialComicStatus() {
  return {
    running: false,
    stage: null,
    provider: "auto",
    concurrency: 0,
    totalPages: 0,
    completedPages: 0,
    successCount: 0,
    failureCount: 0,
    currentPage: null,
    currentTitle: "",
    failedPages: [],
    message: "\u6682\u65E0\u6F2B\u753B\u4EFB\u52A1\u3002"
  };
}
function updateComicStatus(patch) {
  currentComicStatus = {
    ...currentComicStatus,
    ...patch
  };
}
function nowIso() {
  return (/* @__PURE__ */ new Date()).toISOString();
}
function sanitizeName(input) {
  return input.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-").replace(/\s+/g, " ").trim();
}
function createSlug(input) {
  const cleaned = sanitizeName(input).replace(/[^\u4e00-\u9fffA-Za-z0-9 -]/g, "");
  const slug = cleaned.replace(/\s+/g, "-").slice(0, 48).toLowerCase();
  return slug || "comic-project";
}
function stripFrontmatter(markdown) {
  return markdown.replace(/^---[\s\S]*?---\s*/m, "");
}
function extractTitle(markdown, fallback = "\u672A\u547D\u540D\u77E5\u8BC6\u6F2B\u753B") {
  const match = stripFrontmatter(markdown).match(/^#\s+(.+)$/m);
  return sanitizeName(match?.[1] || fallback);
}
function detectLanguage(text) {
  return /[\u4e00-\u9fff]/.test(text) ? "zh" : "en";
}
function inferAudience(markdown) {
  const source = markdown.toLowerCase();
  if (/(教程|how to|guide|步骤|实操|workflow|prompt|代码|编程)/i.test(source)) return "Students / learners";
  if (/(strategy|商业|产品|增长|行业|分析)/i.test(source)) return "Industry professionals";
  return "General readers";
}
function inferNarrativeApproach(markdown) {
  const text = markdown.toLowerCase();
  if (/(历史|timeline|演化|里程碑|chronological|history)/i.test(text)) return "chronological";
  if (/(framework|模型|原则|架构|method|system)/i.test(text)) return "thematic";
  return "section-driven";
}
function readFirstParagraphs(markdown, count = 3) {
  const text = stripFrontmatter(markdown);
  const beforeFirstH2 = text.split(/\n##\s+/)[0] || text;
  return beforeFirstH2.split(/\n{2,}/).map((item) => item.replace(/^#.+$/gm, "").trim()).filter(Boolean).slice(0, count);
}
function splitSections(markdown) {
  const text = stripFrontmatter(markdown);
  const lines = text.split(/\r?\n/);
  const sections = [];
  let current = null;
  for (const line of lines) {
    const heading = line.match(/^##\s+(.+)$/);
    if (heading) {
      if (current) {
        const body = current.lines.join("\n").trim();
        if (body) sections.push({ title: sanitizeName(current.title), body });
      }
      current = {
        title: heading[1].trim(),
        lines: []
      };
      continue;
    }
    if (current) {
      current.lines.push(line);
    }
  }
  if (current) {
    const body = current.lines.join("\n").trim();
    if (body) sections.push({ title: sanitizeName(current.title), body });
  }
  if (!sections.length) {
    const paragraphs = stripFrontmatter(markdown).split(/\n{2,}/).map((item) => item.replace(/^#.+$/gm, "").trim()).filter(Boolean).slice(0, 6);
    return paragraphs.map((paragraph, index) => ({
      title: `\u6838\u5FC3\u5185\u5BB9 ${index + 1}`,
      body: paragraph
    }));
  }
  return sections;
}
function splitIntoSentences(text) {
  return text.replace(/\n+/g, " ").split(/(?<=[。！？.!?])\s+/).map((item) => item.trim()).filter(Boolean);
}
function truncateText(input, length) {
  const normalized = input.replace(/\s+/g, " ").trim();
  if (normalized.length <= length) return normalized;
  return `${normalized.slice(0, length).trim()}...`;
}
function deriveContentPages(markdown, layout) {
  const sections = splitSections(markdown);
  const panelCount = COMIC_LAYOUT_PANEL_COUNT[layout];
  return sections.slice(0, 8).map((section, index) => {
    const sentences = splitIntoSentences(section.body);
    const panels = (sentences.length ? sentences : [section.body]).slice(0, Math.max(1, panelCount)).map((sentence, panelIndex) => ({
      title: `Panel ${panelIndex + 1}`,
      description: truncateText(sentence, 150)
    }));
    return {
      pageNumber: index + 1,
      title: section.title,
      summary: truncateText(section.body, 240),
      panelCount: Math.max(1, panels.length),
      panels,
      filename: `${String(index + 1).padStart(2, "0")}-page-${createSlug(section.title)}.md`,
      imageFilename: `${String(index + 1).padStart(2, "0")}-page-${createSlug(section.title)}.png`
    };
  });
}
function buildCoverPage(markdown, title) {
  const intro = readFirstParagraphs(markdown, 2).join(" ");
  return {
    pageNumber: 0,
    title: "\u5C01\u9762",
    summary: truncateText(intro || title, 220),
    panelCount: 1,
    panels: [
      {
        title: "Cover",
        description: truncateText(intro || `A cover for ${title}`, 160)
      }
    ],
    filename: `00-cover-${createSlug(title)}.md`,
    imageFilename: `00-cover-${createSlug(title)}.png`
  };
}
function derivePagePlans(markdown, title, layout) {
  return [buildCoverPage(markdown, title), ...deriveContentPages(markdown, layout)];
}
function createCharacterDefinitions(title, art) {
  const themeName = title.replace(/[《》]/g, "");
  return [
    {
      name: "\u5C0F\u5BFC",
      role: "Learner / reader proxy",
      age: "18-28",
      appearance: ["\u5706\u8138\u6216\u692D\u5706\u8138", "\u6E05\u723D\u77ED\u53D1", "\u597D\u5947\u548C\u4E13\u6CE8\u7684\u773C\u795E", "\u8F7B\u4FBF\u73B0\u4EE3\u7A7F\u7740"],
      costume: ["\u7B80\u6D01\u4E0A\u8863", "\u4E2D\u6027\u8272\u88E4\u88C5", "\u624B\u6301\u7B14\u8BB0\u672C\u6216\u5E73\u677F"],
      expressions: ["Neutral: curious and calm", "Happy: bright eyes and small smile", "Thinking:\u7709\u5934\u8F7B\u76B1\uFF0C\u624B\u6258\u4E0B\u5DF4"],
      notes: [`Use ${art} style and keep the silhouette recognizable.`]
    },
    {
      name: "\u963F\u535A",
      role: "Mentor / explainer",
      age: "30-45",
      appearance: ["\u8138\u578B\u504F\u957F", "\u7A33\u91CD\u6C14\u8D28", "\u5E26\u773C\u955C\u6216\u8BC6\u522B\u6027\u914D\u9970", "\u59FF\u6001\u6C89\u7A33"],
      costume: ["\u8F7B\u5546\u52A1\u5916\u5957\u6216\u7B80\u6D01\u886C\u886B", "\u914D\u8272\u504F\u6DF1\u84DD\u3001\u7070\u3001\u68D5"],
      expressions: ["Neutral: calm and authoritative", "Explaining: open hand gesture", "Determined: focused eyes"],
      notes: ["Used to explain concepts and connect sections."]
    },
    {
      name: themeName.length > 12 ? "\u4E3B\u9898\u7CBE\u7075" : themeName,
      role: "Topic embodiment / visual metaphor",
      age: "ageless symbolic role",
      appearance: ["\u53EF\u62DF\u4EBA\u5316\u7684\u4E3B\u9898\u5316\u8EAB", "\u4E0E\u6587\u7AE0\u6838\u5FC3\u6982\u5FF5\u76F8\u5173\u7684\u89C6\u89C9\u5143\u7D20", "\u8F6E\u5ED3\u9C9C\u660E"],
      costume: ["\u4E3B\u9898\u76F8\u5173\u56FE\u5F62\u5143\u7D20\u878D\u5165\u5916\u89C2", "\u914D\u8272\u4E0E\u6587\u7AE0\u5173\u952E\u8BCD\u4FDD\u6301\u4E00\u81F4"],
      expressions: ["Neutral: iconic pose", "Active: demonstrates concept visually", "Highlight: serves as page focal element"],
      notes: ["Represents the article\u2019s core concept without becoming too abstract."]
    }
  ];
}
function formatCharacterMarkdown(title, art, tone, characters) {
  const lines = [`# Character Definitions - ${title}`, "", `**Style**: ${art}`, `**Art Direction**: ${COMIC_STYLE_DESCRIPTIONS[art]}`, `**Tone**: ${COMIC_TONE_DESCRIPTIONS[tone]}`, "", "---", ""];
  for (const [index, character] of characters.entries()) {
    lines.push(
      `## Character ${index + 1}: ${character.name}`,
      "",
      `**Role**: ${character.role}`,
      `**Age**: ${character.age}`,
      "",
      "**Appearance**:",
      ...character.appearance.map((item) => `- ${item}`),
      "",
      "**Costume**:",
      ...character.costume.map((item) => `- ${item}`),
      "",
      "**Expression Range**:",
      ...character.expressions.map((item) => `- ${item}`),
      "",
      "**Visual Reference Notes**:",
      ...character.notes.map((item) => `- ${item}`),
      "",
      "---",
      ""
    );
  }
  lines.push(
    "## Reference Sheet Prompt",
    "",
    `Character reference sheet in ${art} style, ${COMIC_STYLE_DESCRIPTIONS[art]}`,
    `Tone direction: ${COMIC_TONE_DESCRIPTIONS[tone]}`,
    "",
    ...characters.map((character) => `- ${character.name}: ${character.role}; ${character.appearance.join("\uFF1B")}; ${character.costume.join("\uFF1B")}`),
    "",
    "White background, clear labels under each character, front view plus expression variations.",
    ""
  );
  return lines.join("\n");
}
function buildAnalysisMarkdown(markdown, manifest, pagePlans) {
  const title = manifest.title;
  const language = manifest.language === "auto" ? detectLanguage(markdown) : manifest.language;
  const themes = splitSections(markdown).slice(0, 4).map((section) => section.title);
  const introParagraphs = readFirstParagraphs(markdown, 3);
  return [
    "---",
    `title: "${title}"`,
    `topic: "${title}"`,
    `time_span: ""`,
    `source_language: "${detectLanguage(markdown)}"`,
    `user_language: "${language}"`,
    `aspect_ratio: "${manifest.aspect}"`,
    `recommended_page_count: ${pagePlans.length}`,
    `recommended_art: "${manifest.art}"`,
    `recommended_tone: "${manifest.tone}"`,
    "---",
    "",
    `# ${title} - Analysis`,
    "",
    "## Target Audience",
    `- ${inferAudience(markdown)}`,
    "- Readers who want a visual summary they can grasp quickly.",
    "",
    "## Value Proposition",
    ...introParagraphs.map((paragraph) => `- ${truncateText(paragraph, 120)}`),
    "",
    "## Core Themes",
    ...themes.map((theme) => `- ${theme}`),
    "",
    "## Key Figures & Story Arcs",
    "- \u5C0F\u5BFC\uFF1A\u4EE3\u8868\u8BFB\u8005\u7684\u63D0\u95EE\u4E0E\u7406\u89E3\u8DEF\u5F84\u3002",
    "- \u963F\u535A\uFF1A\u8D1F\u8D23\u89E3\u91CA\u3001\u8FDE\u63A5\u7AE0\u8282\u4E0E\u7ED9\u51FA\u65B9\u6CD5\u3002",
    `- ${title.replace(/[《》]/g, "") || "\u4E3B\u9898\u7CBE\u7075"}\uFF1A\u4F5C\u4E3A\u6838\u5FC3\u4E3B\u9898\u7684\u53EF\u89C6\u5316\u5316\u8EAB\u3002`,
    "",
    "## Recommended Approaches",
    `- Narrative approach: ${inferNarrativeApproach(markdown)}`,
    `- Layout: ${manifest.layout}`,
    `- Art style: ${manifest.art}`,
    `- Tone: ${manifest.tone}`,
    ""
  ].join("\n");
}
function buildStoryboardMarkdown(markdown, manifest, pagePlans) {
  const language = manifest.language === "auto" ? detectLanguage(markdown) : manifest.language;
  const lines = [
    "---",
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
    "---",
    "",
    `# ${manifest.title} - Knowledge Comic Storyboard`,
    "",
    `**Character Reference**: characters/characters.png`,
    "",
    "---",
    ""
  ];
  for (const page of pagePlans) {
    if (page.pageNumber === 0) {
      lines.push(
        "## Cover",
        "",
        `**Filename**: ${page.imageFilename}`,
        `**Core Message**: ${page.summary}`,
        "",
        "**Visual Design**:",
        "- Title typography should clearly express the article theme",
        "- Main visual should combine the explainer characters with the topic embodiment",
        "- Keep strong hierarchy and room for subtitle / hook",
        "",
        "**Visual Prompt**:",
        `Create a comic cover for "${manifest.title}" in ${manifest.art} style with ${manifest.tone} tone. ${page.summary}`,
        "",
        "---",
        ""
      );
      continue;
    }
    lines.push(
      `## Page ${page.pageNumber} / ${pagePlans.length - 1}`,
      "",
      `**Filename**: ${page.imageFilename}`,
      `**Layout**: ${manifest.layout}`,
      `**Narrative Layer**: Main narrative`,
      `**Core Message**: ${page.summary}`,
      "",
      "### Panel Layout",
      "",
      `**Panel Count**: ${page.panelCount}`,
      `**Layout Type**: ${manifest.layout}`,
      ""
    );
    for (const [panelIndex, panel] of page.panels.entries()) {
      lines.push(
        `#### Panel ${panelIndex + 1} (Position: ${panelIndex + 1})`,
        "",
        `**Scene**: ${page.title}`,
        "**Image Description**:",
        `- Camera angle: ${panelIndex === 0 ? "wide shot" : panelIndex === page.panels.length - 1 ? "close-up" : "eye level"}`,
        `- Characters: \u5C0F\u5BFC, \u963F\u535A, and the theme character reacting to "${page.title}"`,
        `- Environment: ${panel.description}`,
        `- Lighting: match ${manifest.tone} tone`,
        `- Color tone: align with ${manifest.art}`,
        "",
        "**Text Elements**:",
        `- Narrator box: "${truncateText(panel.description, 80)}"`,
        ""
      );
    }
    lines.push(`**Page Hook**: Lead naturally into the next page or section.`, "", "**Visual Prompt**:", `Full comic page for "${page.title}". ${page.summary}`, "", "---", "");
  }
  return lines.join("\n");
}
function buildPromptContent(page, manifest, charactersMarkdown) {
  const characterRef = charactersMarkdown.split("## Reference Sheet Prompt")[0].replace(/^# Character Definitions.*$/m, "").trim();
  const promptLines = [
    `# ${page.pageNumber === 0 ? "Cover" : `Page ${page.pageNumber}`} Prompt`,
    "",
    "## Character Reference (maintain consistency)",
    characterRef,
    "",
    "## Page Content",
    `- Page title: ${page.title}`,
    `- Layout: ${manifest.layout}`,
    `- Aspect ratio: ${manifest.aspect}`,
    `- Art style: ${manifest.art}`,
    `- Tone: ${manifest.tone}`,
    `- Summary: ${page.summary}`,
    "",
    "## Panel Breakdown",
    ...page.panels.map((panel, index) => `- Panel ${index + 1}: ${panel.description}`),
    "",
    "## Generation Prompt",
    `Create a ${page.pageNumber === 0 ? "cover" : "comic page"} in ${manifest.art} style with ${manifest.tone} tone.`,
    `Use ${manifest.layout} panel rhythm and keep the page readable in ${manifest.aspect}.`,
    `Main topic: ${page.title}.`,
    `Summary: ${page.summary}.`,
    `The three recurring characters must remain visually stable across pages.`,
    "Large readable Chinese text only when needed, avoid clutter, and maintain comic storytelling clarity.",
    ""
  ];
  return promptLines.join("\n");
}
function isProviderConfigured(provider, env) {
  if (provider === "grsai") return Boolean(env.GRSAI_API_KEY);
  if (provider === "google") return Boolean(env.GOOGLE_API_KEY || env.GEMINI_API_KEY);
  if (provider === "openai") return Boolean(env.OPENAI_API_KEY);
  if (provider === "dashscope") return Boolean(env.DASHSCOPE_API_KEY);
  return false;
}
function chooseProvider(preferred, env) {
  if (preferred && preferred !== "auto") {
    return isProviderConfigured(preferred, env) ? preferred : "auto";
  }
  if (env.GOOGLE_API_KEY || env.GEMINI_API_KEY) return "google";
  if (env.OPENAI_API_KEY) return "openai";
  if (env.DASHSCOPE_API_KEY) return "dashscope";
  if (env.GRSAI_API_KEY) return "grsai";
  return "auto";
}
async function readImageEnv() {
  const paths = getSkillPaths();
  const merged = await readMergedEnvFiles([
    join2(homedir(), ".baoyu-skills", ".env"),
    join2(paths.workspaceSkillsRoot, "..", ".env.local"),
    paths.imageEnvPath
  ]);
  return {
    GRSAI_API_KEY: merged.GRSAI_API_KEY || process.env.GRSAI_API_KEY || "",
    GRSAI_BASE_URL: merged.GRSAI_BASE_URL || process.env.GRSAI_BASE_URL || "",
    GRSAI_IMAGE_MODEL: merged.GRSAI_IMAGE_MODEL || process.env.GRSAI_IMAGE_MODEL || "",
    GOOGLE_API_KEY: merged.GOOGLE_API_KEY || process.env.GOOGLE_API_KEY || "",
    GEMINI_API_KEY: merged.GEMINI_API_KEY || process.env.GEMINI_API_KEY || "",
    GOOGLE_IMAGE_MODEL: merged.GOOGLE_IMAGE_MODEL || process.env.GOOGLE_IMAGE_MODEL || "",
    OPENAI_API_KEY: merged.OPENAI_API_KEY || process.env.OPENAI_API_KEY || "",
    OPENAI_IMAGE_MODEL: merged.OPENAI_IMAGE_MODEL || process.env.OPENAI_IMAGE_MODEL || "",
    DASHSCOPE_API_KEY: merged.DASHSCOPE_API_KEY || process.env.DASHSCOPE_API_KEY || "",
    DASHSCOPE_IMAGE_MODEL: merged.DASHSCOPE_IMAGE_MODEL || process.env.DASHSCOPE_IMAGE_MODEL || "",
    COMIC_UPLOAD_ENDPOINT: merged.COMIC_UPLOAD_ENDPOINT || process.env.COMIC_UPLOAD_ENDPOINT || "",
    COMIC_UPLOAD_BEARER_TOKEN: merged.COMIC_UPLOAD_BEARER_TOKEN || process.env.COMIC_UPLOAD_BEARER_TOKEN || ""
  };
}
async function readComicPreferencesFile() {
  const paths = getSkillPaths();
  if (!existsSync2(paths.comicPreferencesPath)) {
    return DEFAULT_COMIC_PREFERENCES;
  }
  const raw = await readFile2(paths.comicPreferencesPath, "utf-8");
  const yaml = raw.match(/^---\s*([\s\S]*?)\s*---/m)?.[1] || "";
  const lines = yaml.split(/\r?\n/);
  const next = { ...DEFAULT_COMIC_PREFERENCES };
  let section = "";
  for (const line of lines) {
    if (!line.trim()) continue;
    if (!line.startsWith("  ")) {
      const match = line.match(/^([A-Za-z_]+):\s*(.*)$/);
      if (!match) continue;
      section = match[2].trim() ? "" : match[1];
      const topValue = match[2].trim().replace(/['"]/g, "");
      if (match[1] === "preferred_art") next.preferredArt = topValue === "null" ? "auto" : topValue || "auto";
      if (match[1] === "preferred_tone") next.preferredTone = topValue === "null" ? "auto" : topValue || "auto";
      if (match[1] === "preferred_layout") next.preferredLayout = topValue === "null" ? "auto" : topValue || "auto";
      if (match[1] === "preferred_aspect") next.preferredAspect = topValue === "null" ? "auto" : topValue || "auto";
      if (match[1] === "language") next.language = topValue === "null" ? "auto" : topValue || "auto";
      continue;
    }
    const nested = line.match(/^\s{2}([A-Za-z_]+):\s*(.*)$/);
    if (!nested) continue;
    const value = nested[2].trim().replace(/['"]/g, "");
    if (section === "watermark") {
      if (nested[1] === "enabled") next.watermarkEnabled = value === "true";
      if (nested[1] === "content") next.watermarkContent = value === "null" ? "" : value;
      if (nested[1] === "position") next.watermarkPosition = value || "bottom-right";
    }
  }
  return next;
}
async function writeComicPreferencesFile(preferences) {
  const paths = getSkillPaths();
  await mkdir2(join2(paths.localSkillConfigRoot, "baoyu-comic"), { recursive: true });
  const content = [
    "---",
    "version: 2",
    "watermark:",
    `  enabled: ${preferences.watermarkEnabled ? "true" : "false"}`,
    `  content: "${preferences.watermarkContent.replace(/"/g, '\\"')}"`,
    `  position: ${preferences.watermarkPosition}`,
    `preferred_art: ${preferences.preferredArt === "auto" ? "null" : preferences.preferredArt}`,
    `preferred_tone: ${preferences.preferredTone === "auto" ? "null" : preferences.preferredTone}`,
    `preferred_layout: ${preferences.preferredLayout === "auto" ? "null" : preferences.preferredLayout}`,
    `preferred_aspect: ${preferences.preferredAspect === "auto" ? "null" : `"${preferences.preferredAspect}"`}`,
    `language: ${preferences.language === "auto" ? "null" : preferences.language}`,
    "character_presets: []",
    "---",
    ""
  ].join("\n");
  await writeFile2(paths.comicPreferencesPath, content, "utf-8");
}
async function checkBunAvailable() {
  try {
    const result = await runCommand(NPX_COMMAND, ["-y", "bun", "--version"], {
      cwd: getSkillPaths().workspaceSkillsRoot,
      shell: process.platform === "win32"
    });
    const version = result.stdout.trim() || result.stderr.trim();
    return {
      available: result.exitCode === 0,
      version
    };
  } catch {
    return {
      available: false,
      version: ""
    };
  }
}
async function readProjectManifest(projectPath) {
  const manifestPath = join2(projectPath, "project.json");
  const raw = await readFile2(manifestPath, "utf-8");
  return JSON.parse(raw);
}
async function writeProjectManifest(projectPath, manifest) {
  await writeFile2(join2(projectPath, "project.json"), JSON.stringify(manifest, null, 2), "utf-8");
}
async function loadProjectContext(projectPath) {
  const manifest = await readProjectManifest(projectPath);
  const sourceMarkdown = await readFile2(manifest.sourcePath, "utf-8");
  return {
    manifest,
    projectPath,
    sourceMarkdown,
    pagePlans: derivePagePlans(sourceMarkdown, manifest.title, manifest.layout)
  };
}
async function runBunScript(scriptPath, args, env) {
  return runCommand(NPX_COMMAND, ["-y", "bun", scriptPath, "--", ...args], {
    cwd: getSkillPaths().workspaceSkillsRoot,
    env,
    shell: process.platform === "win32"
  });
}
function createUniqueProjectPath(title) {
  const paths = getSkillPaths();
  const slug = createSlug(title);
  let finalSlug = slug;
  let projectPath = join2(paths.comicOutputRoot, finalSlug);
  if (existsSync2(projectPath)) {
    const stamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[-:TZ.]/g, "").slice(0, 14);
    finalSlug = `${slug}-${stamp}`;
    projectPath = join2(paths.comicOutputRoot, finalSlug);
  }
  return { slug: finalSlug, projectPath };
}
async function ensureProjectStructure(projectPath) {
  await mkdir2(projectPath, { recursive: true });
  await mkdir2(join2(projectPath, "prompts"), { recursive: true });
  await mkdir2(join2(projectPath, "characters"), { recursive: true });
}
async function writeAnalysisStage(context) {
  const analysisMarkdown = buildAnalysisMarkdown(context.sourceMarkdown, context.manifest, context.pagePlans);
  await writeFile2(join2(context.projectPath, "analysis.md"), analysisMarkdown, "utf-8");
}
async function writeStoryboardStage(context) {
  const characters = createCharacterDefinitions(context.manifest.title, context.manifest.art);
  const charactersMarkdown = formatCharacterMarkdown(context.manifest.title, context.manifest.art, context.manifest.tone, characters);
  const storyboardMarkdown = buildStoryboardMarkdown(context.sourceMarkdown, context.manifest, context.pagePlans);
  await writeFile2(join2(context.projectPath, "characters", "characters.md"), charactersMarkdown, "utf-8");
  await writeFile2(join2(context.projectPath, "storyboard.md"), storyboardMarkdown, "utf-8");
}
async function writePromptStage(context) {
  const charactersMarkdown = await readFile2(join2(context.projectPath, "characters", "characters.md"), "utf-8");
  for (const page of context.pagePlans) {
    const promptPath = join2(context.projectPath, "prompts", page.filename);
    await writeFile2(promptPath, buildPromptContent(page, context.manifest, charactersMarkdown), "utf-8");
  }
}
function buildImageEnvForCommand(env) {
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
    DASHSCOPE_IMAGE_MODEL: env.DASHSCOPE_IMAGE_MODEL
  };
}
async function uploadCharacterReference(filePath, env) {
  if (!env.COMIC_UPLOAD_ENDPOINT) return "";
  const bytes = await readFile2(filePath);
  const form = new FormData();
  form.append("file", new Blob([bytes]), basename(filePath));
  const response = await fetch(env.COMIC_UPLOAD_ENDPOINT, {
    method: "POST",
    headers: env.COMIC_UPLOAD_BEARER_TOKEN ? {
      Authorization: `Bearer ${env.COMIC_UPLOAD_BEARER_TOKEN}`
    } : void 0,
    body: form
  });
  if (!response.ok) {
    throw new Error(`Upload failed (${response.status})`);
  }
  const parsed = await response.json();
  if (!parsed.url) {
    throw new Error("Upload response missing url");
  }
  return parsed.url;
}
async function generateCharacterSheet(context, env, provider) {
  const paths = getSkillPaths();
  const characterPromptPath = join2(context.projectPath, "characters", "characters.md");
  const characterImagePath = context.manifest.characterReferencePath;
  const args = [
    paths.imageGenScriptPath,
    "--promptfiles",
    characterPromptPath,
    "--image",
    characterImagePath,
    "--provider",
    provider,
    "--ar",
    "4:3",
    "--json"
  ];
  const result = await runBunScript(paths.imageGenScriptPath, args.slice(1), buildImageEnvForCommand(env));
  if (result.exitCode !== 0 || !existsSync2(characterImagePath)) {
    throw new Error(result.stderr || result.stdout || "Failed to generate character sheet");
  }
}
async function generatePageImage(payload) {
  const paths = getSkillPaths();
  const args = [
    paths.imageGenScriptPath,
    "--promptfiles",
    payload.promptPath,
    "--image",
    payload.imagePath,
    "--provider",
    payload.provider,
    "--ar",
    payload.aspect,
    "--json"
  ];
  if (payload.provider === "google" || payload.provider === "openai") {
    args.push("--ref", payload.characterReferencePath);
  }
  if (payload.provider === "grsai" && payload.characterReferenceUrl) {
    args.push("--ref-url", payload.characterReferenceUrl);
  }
  const result = await runBunScript(paths.imageGenScriptPath, args.slice(1), buildImageEnvForCommand(payload.env));
  if (result.exitCode !== 0 || !existsSync2(payload.imagePath)) {
    throw new Error(result.stderr || result.stdout || `Failed to generate ${basename(payload.imagePath)}`);
  }
}
async function mergeComicPdf(projectPath) {
  const paths = getSkillPaths();
  const result = await runBunScript(paths.comicMergePdfScriptPath, [projectPath], {});
  if (result.exitCode !== 0) {
    throw new Error(result.stderr || result.stdout || "Failed to merge comic PDF");
  }
}
function summarizeProject(projectPath, manifest) {
  const coverFile = existsSync2(join2(projectPath, `00-cover-${manifest.slug}.png`)) ? join2(projectPath, `00-cover-${manifest.slug}.png`) : existsSync2(join2(projectPath, `00-cover-${createSlug(manifest.title)}.png`)) ? join2(projectPath, `00-cover-${createSlug(manifest.title)}.png`) : void 0;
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
    coverPath: coverFile
  };
}
async function buildProjectDetail(projectPath) {
  const manifest = await readProjectManifest(projectPath);
  const sourceMarkdown = existsSync2(manifest.sourcePath) ? await readFile2(manifest.sourcePath, "utf-8") : "";
  const analysisPath = join2(projectPath, "analysis.md");
  const storyboardPath = join2(projectPath, "storyboard.md");
  const charactersPath = join2(projectPath, "characters", "characters.md");
  const promptsDir = join2(projectPath, "prompts");
  const promptFiles = existsSync2(promptsDir) ? await Promise.all(
    (await readdir(promptsDir)).filter((file) => file.endsWith(".md")).sort().map(async (file) => {
      const path = join2(promptsDir, file);
      return {
        name: file,
        path,
        content: await readFile2(path, "utf-8"),
        pageNumber: Number.parseInt(file.slice(0, 2), 10) || 0
      };
    })
  ) : [];
  const pages = promptFiles.map((promptFile) => {
    const imagePath = join2(projectPath, promptFile.name.replace(/\.md$/i, ".png"));
    return {
      pageNumber: promptFile.pageNumber,
      title: promptFile.name.startsWith("00-") ? "\u5C01\u9762" : basename(promptFile.name, ".md"),
      imagePath,
      promptPath: promptFile.path,
      promptContent: promptFile.content,
      ready: existsSync2(imagePath)
    };
  });
  const summary = summarizeProject(projectPath, manifest);
  return {
    ...summary,
    sourcePath: manifest.sourcePath,
    sourceMarkdown,
    analysisMarkdown: existsSync2(analysisPath) ? await readFile2(analysisPath, "utf-8") : "",
    storyboardMarkdown: existsSync2(storyboardPath) ? await readFile2(storyboardPath, "utf-8") : "",
    charactersMarkdown: existsSync2(charactersPath) ? await readFile2(charactersPath, "utf-8") : "",
    promptFiles,
    pages,
    characterReferencePath: existsSync2(manifest.characterReferencePath) ? manifest.characterReferencePath : void 0,
    characterReferenceUrl: manifest.characterReferenceUrl
  };
}
async function refreshManifestCounts(projectPath) {
  const manifest = await readProjectManifest(projectPath);
  const files = await readdir(projectPath);
  manifest.imageCount = files.filter((file) => /^(\d+)-(cover|page)-.+\.(png|jpg|jpeg)$/i.test(file)).length;
  manifest.updatedAt = nowIso();
  await writeProjectManifest(projectPath, manifest);
  return manifest;
}
async function executeComicStage(projectPath, stage, providerOverride, pageSubset) {
  const env = await readImageEnv();
  const context = await loadProjectContext(projectPath);
  const manifest = context.manifest;
  const needsImageProvider = stage === "images";
  const resolvedProvider = needsImageProvider ? chooseProvider(providerOverride || manifest.provider, env) : manifest.provider;
  if (needsImageProvider && resolvedProvider === "auto") {
    throw new Error("\u5F53\u524D\u9009\u4E2D\u7684\u56FE\u50CF provider \u672A\u914D\u7F6E\u53EF\u7528 key\uFF0C\u8BF7\u5148\u5728\u914D\u7F6E\u4E2D\u5FC3\u5B8C\u6210\u56FE\u50CF\u751F\u6210\u914D\u7F6E\u3002");
  }
  if (needsImageProvider) {
    manifest.provider = resolvedProvider;
  }
  manifest.stage = stage;
  manifest.updatedAt = nowIso();
  await writeProjectManifest(projectPath, manifest);
  if (stage === "analysis") {
    await writeAnalysisStage(context);
    updateComicStatus({ message: "analysis.md \u5DF2\u751F\u6210\u3002" });
    return;
  }
  if (!existsSync2(join2(projectPath, "analysis.md"))) {
    await writeAnalysisStage(context);
  }
  if (stage === "storyboard") {
    await writeStoryboardStage(context);
    updateComicStatus({ message: "storyboard.md \u4E0E characters.md \u5DF2\u751F\u6210\u3002" });
    return;
  }
  if (!existsSync2(join2(projectPath, "storyboard.md")) || !existsSync2(join2(projectPath, "characters", "characters.md"))) {
    await writeStoryboardStage(context);
  }
  if (stage === "prompts") {
    await writePromptStage(context);
    updateComicStatus({ message: "prompts \u5DF2\u751F\u6210\u3002" });
    return;
  }
  if ((stage === "images" || stage === "pdf") && !await stat(join2(projectPath, "prompts")).catch(() => null)) {
    await writePromptStage(context);
  }
  if (stage === "images" || stage === "pdf") {
    const characterReferencePath = manifest.characterReferencePath;
    const needsCharacterSheet = resolvedProvider !== "grsai" || Boolean(env.COMIC_UPLOAD_ENDPOINT);
    let characterReferenceUrl = "";
    if (needsCharacterSheet && !existsSync2(characterReferencePath)) {
      updateComicStatus({
        message: "\u6B63\u5728\u751F\u6210\u89D2\u8272\u53C2\u8003\u56FE...",
        currentTitle: "characters.png"
      });
      await generateCharacterSheet(context, env, resolvedProvider);
    }
    if (resolvedProvider === "grsai" && env.COMIC_UPLOAD_ENDPOINT) {
      try {
        characterReferenceUrl = await uploadCharacterReference(characterReferencePath, env);
        manifest.characterReferenceUrl = characterReferenceUrl;
        await writeProjectManifest(projectPath, manifest);
      } catch (error) {
        pushLog("comic", `\u89D2\u8272\u53C2\u8003\u56FE\u4E0A\u4F20\u5931\u8D25\uFF0C\u56DE\u9000\u4E3A\u7EAF prompt \u4E00\u81F4\u6027\uFF1A${error instanceof Error ? error.message : String(error)}`);
      }
    } else if (resolvedProvider === "grsai") {
      pushLog("comic", "\u5F53\u524D\u672A\u914D\u7F6E\u89D2\u8272\u56FE\u4E0A\u4F20\uFF0C\u76F4\u63A5\u4F7F\u7528 prompts \u5185\u5D4C\u89D2\u8272\u63CF\u8FF0\u8FDB\u884C\u5E76\u53D1\u51FA\u56FE\u3002");
    }
    const promptFiles = await readdir(join2(projectPath, "prompts"));
    const promptTargets = promptFiles.filter((file) => file.endsWith(".md")).sort().filter((file) => !pageSubset?.length || pageSubset.includes(Number.parseInt(file.slice(0, 2), 10) || 0));
    updateComicStatus({
      totalPages: promptTargets.length,
      completedPages: 0,
      successCount: 0,
      failureCount: 0,
      failedPages: [],
      currentPage: null,
      currentTitle: "",
      provider: resolvedProvider,
      concurrency: Math.min(COMIC_IMAGE_CONCURRENCY, Math.max(promptTargets.length, 1))
    });
    const failedPages = [];
    let nextIndex = 0;
    let completedCount = 0;
    let successCount = 0;
    const worker = async () => {
      while (true) {
        const index = nextIndex++;
        if (index >= promptTargets.length) return;
        const promptFile = promptTargets[index];
        const pageNumber = Number.parseInt(promptFile.slice(0, 2), 10) || 0;
        const promptPath = join2(projectPath, "prompts", promptFile);
        const imagePath = join2(projectPath, promptFile.replace(/\.md$/i, ".png"));
        const promptContent = await readFile2(promptPath, "utf-8");
        updateComicStatus({
          currentPage: pageNumber,
          currentTitle: promptFile,
          message: `\u6B63\u5728\u751F\u6210\u7B2C ${pageNumber} \u9875\uFF1A${promptFile}`
        });
        pushLog("comic", `\u5F00\u59CB\u751F\u6210\u9875\u9762 ${pageNumber}: ${promptFile}`);
        try {
          await generatePageImage({
            projectPath,
            promptPath,
            imagePath,
            aspect: manifest.aspect,
            provider: resolvedProvider,
            env,
            characterReferencePath,
            characterReferenceUrl
          });
          completedCount += 1;
          successCount += 1;
          updateComicStatus({
            completedPages: completedCount,
            successCount,
            failureCount: failedPages.length,
            message: `\u5DF2\u751F\u6210 ${completedCount}/${promptTargets.length} \u9875`
          });
          pushLog("comic", `\u9875\u9762\u751F\u6210\u6210\u529F ${pageNumber}: ${promptFile}`);
        } catch (error) {
          completedCount += 1;
          failedPages.push(pageNumber);
          pushLog("comic", `\u9875\u9762\u751F\u6210\u5931\u8D25 ${promptFile}: ${error instanceof Error ? error.message : String(error)}
${promptContent}`);
          updateComicStatus({
            completedPages: completedCount,
            successCount,
            failureCount: failedPages.length,
            failedPages: [...failedPages],
            message: `\u9875\u9762\u751F\u6210\u90E8\u5206\u5931\u8D25\uFF0C\u5DF2\u5B8C\u6210 ${completedCount}/${promptTargets.length} \u9875`
          });
        }
      }
    };
    await Promise.all(
      Array.from(
        { length: Math.min(COMIC_IMAGE_CONCURRENCY, Math.max(promptTargets.length, 1)) },
        () => worker()
      )
    );
    await refreshManifestCounts(projectPath);
    if (stage === "images") {
      return;
    }
  }
  if (stage === "pdf") {
    await mergeComicPdf(projectPath);
    const pdfPath = join2(projectPath, `${basename(projectPath)}.pdf`);
    const manifestAfterPdf = await readProjectManifest(projectPath);
    manifestAfterPdf.pdfPath = pdfPath;
    manifestAfterPdf.stage = "pdf";
    manifestAfterPdf.updatedAt = nowIso();
    await writeProjectManifest(projectPath, manifestAfterPdf);
    updateComicStatus({
      message: "\u6F2B\u753B PDF \u5DF2\u751F\u6210\u3002"
    });
  }
}
async function getComicEnvironmentStatus() {
  const paths = getSkillPaths();
  const env = await readImageEnv();
  const bun = await checkBunAvailable();
  const availableProviders = [];
  if (env.GRSAI_API_KEY) availableProviders.push("grsai");
  if (env.GOOGLE_API_KEY || env.GEMINI_API_KEY) availableProviders.push("google");
  if (env.OPENAI_API_KEY) availableProviders.push("openai");
  if (env.DASHSCOPE_API_KEY) availableProviders.push("dashscope");
  const imageGenAvailable = existsSync2(paths.imageGenScriptPath);
  const comicSkillAvailable = existsSync2(paths.comicSkillDir);
  const preferences = existsSync2(paths.comicPreferencesPath);
  const message = !imageGenAvailable ? "\u672A\u627E\u5230 baoyu-image-gen\u3002" : !comicSkillAvailable ? "\u672A\u627E\u5230 baoyu-comic\u3002" : !bun.available ? "\u672A\u68C0\u6D4B\u5230 bun \u8FD0\u884C\u65F6\u3002" : availableProviders.length ? `\u53EF\u7528 provider\uFF1A${availableProviders.join(", ")}` : "\u5DF2\u627E\u5230\u6280\u80FD\uFF0C\u4F46\u8FD8\u672A\u914D\u7F6E\u4EFB\u4F55\u56FE\u50CF provider key\u3002";
  return {
    skillReady: imageGenAvailable && comicSkillAvailable && bun.available,
    bunAvailable: bun.available,
    bunVersion: bun.version || void 0,
    imageGenAvailable,
    comicSkillPath: paths.comicSkillDir,
    imageGenSkillPath: paths.imageGenDir,
    imageEnvPath: paths.imageEnvPath,
    preferencesPath: paths.comicPreferencesPath,
    comicOutputRoot: paths.comicOutputRoot,
    uploadConfigured: Boolean(env.COMIC_UPLOAD_ENDPOINT),
    availableProviders,
    message: preferences ? message : `${message} \u5C1A\u672A\u521D\u59CB\u5316\u6F2B\u753B\u504F\u597D\u3002`
  };
}
async function getComicPreferences() {
  const exists = existsSync2(getSkillPaths().comicPreferencesPath);
  const data = await readComicPreferencesFile();
  return {
    success: true,
    message: exists ? "\u5DF2\u8BFB\u53D6\u6F2B\u753B\u504F\u597D\u3002" : "\u5F53\u524D\u8FD8\u6CA1\u6709\u6F2B\u753B\u504F\u597D\uFF0C\u5DF2\u4F7F\u7528\u9ED8\u8BA4\u503C\u3002",
    data
  };
}
async function saveComicPreferences(payload) {
  await writeComicPreferencesFile(payload);
  pushLog("comic", "\u5DF2\u4FDD\u5B58\u6F2B\u753B\u504F\u597D");
  return {
    success: true,
    message: "\u6F2B\u753B\u504F\u597D\u5DF2\u4FDD\u5B58\u3002",
    data: payload
  };
}
async function createComicProject(payload) {
  const paths = getSkillPaths();
  const title = sanitizeName(payload.title?.trim() || extractTitle(payload.markdown));
  const { slug, projectPath } = createUniqueProjectPath(title);
  await mkdir2(paths.comicOutputRoot, { recursive: true });
  await ensureProjectStructure(projectPath);
  const sourcePath = join2(projectPath, `source-${slug}.md`);
  await writeFile2(sourcePath, payload.markdown, "utf-8");
  const manifest = {
    version: 1,
    slug,
    title,
    provider: payload.provider || "auto",
    art: payload.art,
    tone: payload.tone,
    layout: payload.layout,
    aspect: payload.aspect,
    language: payload.language,
    stage: "idle",
    pageCount: derivePagePlans(payload.markdown, title, payload.layout).length,
    imageCount: 0,
    sourcePath,
    characterReferencePath: join2(projectPath, "characters", "characters.png"),
    createdAt: nowIso(),
    updatedAt: nowIso()
  };
  await writeProjectManifest(projectPath, manifest);
  pushLog("comic", `\u5DF2\u521B\u5EFA\u6F2B\u753B\u9879\u76EE\uFF1A${projectPath}`);
  return {
    success: true,
    message: "\u6F2B\u753B\u9879\u76EE\u5DF2\u521B\u5EFA\u3002",
    data: await buildProjectDetail(projectPath)
  };
}
function getComicTaskStatus() {
  return currentComicStatus;
}
async function listComicProjects() {
  const paths = getSkillPaths();
  if (!existsSync2(paths.comicOutputRoot)) {
    return {
      success: true,
      message: "\u5F53\u524D\u8FD8\u6CA1\u6709\u77E5\u8BC6\u6F2B\u753B\u9879\u76EE\u3002",
      data: []
    };
  }
  const projects = await readdir(paths.comicOutputRoot, { withFileTypes: true });
  const summaries = [];
  for (const entry of projects) {
    if (!entry.isDirectory()) continue;
    const projectPath = join2(paths.comicOutputRoot, entry.name);
    const manifestPath = join2(projectPath, "project.json");
    if (!existsSync2(manifestPath)) continue;
    const manifest = await readProjectManifest(projectPath);
    summaries.push(summarizeProject(projectPath, manifest));
  }
  summaries.sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  return {
    success: true,
    message: summaries.length ? "\u5DF2\u52A0\u8F7D\u6F2B\u753B\u9879\u76EE\u5217\u8868\u3002" : "\u5F53\u524D\u8FD8\u6CA1\u6709\u77E5\u8BC6\u6F2B\u753B\u9879\u76EE\u3002",
    data: summaries
  };
}
async function getComicProjectDetail(projectPath) {
  if (!existsSync2(projectPath)) {
    return {
      success: false,
      message: "\u627E\u4E0D\u5230\u6307\u5B9A\u7684\u6F2B\u753B\u9879\u76EE\u76EE\u5F55\u3002"
    };
  }
  return {
    success: true,
    message: "\u5DF2\u52A0\u8F7D\u6F2B\u753B\u9879\u76EE\u8BE6\u60C5\u3002",
    data: await buildProjectDetail(projectPath)
  };
}
async function runComicStage(payload) {
  if (currentComicStatus.running) {
    return {
      success: false,
      message: "\u5F53\u524D\u5DF2\u6709\u6F2B\u753B\u4EFB\u52A1\u5728\u8FD0\u884C\uFF0C\u8BF7\u7B49\u5F85\u5B8C\u6210\u3002",
      data: currentComicStatus
    };
  }
  currentComicStatus = createInitialComicStatus();
  updateComicStatus({
    running: true,
    stage: payload.stage,
    projectPath: payload.projectPath,
    provider: payload.provider || "auto",
    concurrency: payload.stage === "images" ? COMIC_IMAGE_CONCURRENCY : 1,
    message: `\u6B63\u5728\u6267\u884C ${payload.stage} \u9636\u6BB5...`
  });
  const isImmediateStage = payload.stage === "analysis" || payload.stage === "storyboard" || payload.stage === "prompts";
  if (isImmediateStage) {
    try {
      await executeComicStage(payload.projectPath, payload.stage, payload.provider);
      const manifest = await readProjectManifest(payload.projectPath);
      updateComicStatus({
        running: false,
        provider: manifest.provider,
        message: currentComicStatus.message
      });
      return {
        success: true,
        message: currentComicStatus.message,
        data: currentComicStatus
      };
    } catch (error) {
      updateComicStatus({
        running: false,
        message: error instanceof Error ? error.message : "\u6F2B\u753B\u4EFB\u52A1\u5F02\u5E38\u7ED3\u675F\u3002"
      });
      return {
        success: false,
        message: currentComicStatus.message,
        data: currentComicStatus
      };
    }
  }
  void executeComicStage(payload.projectPath, payload.stage, payload.provider).then(async () => {
    const manifest = await readProjectManifest(payload.projectPath);
    updateComicStatus({
      running: false,
      provider: manifest.provider,
      message: currentComicStatus.message
    });
  }).catch((error) => {
    updateComicStatus({
      running: false,
      message: error instanceof Error ? error.message : "\u6F2B\u753B\u4EFB\u52A1\u5F02\u5E38\u7ED3\u675F\u3002"
    });
  });
  return {
    success: true,
    message: currentComicStatus.message,
    data: currentComicStatus
  };
}
async function regenerateComicPages(payload) {
  if (currentComicStatus.running) {
    return {
      success: false,
      message: "\u5F53\u524D\u5DF2\u6709\u6F2B\u753B\u4EFB\u52A1\u5728\u8FD0\u884C\uFF0C\u8BF7\u7B49\u5F85\u5B8C\u6210\u3002",
      data: currentComicStatus
    };
  }
  currentComicStatus = createInitialComicStatus();
  updateComicStatus({
    running: true,
    stage: "images",
    projectPath: payload.projectPath,
    provider: payload.provider || "auto",
    message: `\u6B63\u5728\u91CD\u751F\u6210\u6307\u5B9A\u9875\u9762\uFF1A${payload.pages.join(", ")}`
  });
  void executeComicStage(payload.projectPath, "images", payload.provider, payload.pages).then(async () => {
    const manifest = await refreshManifestCounts(payload.projectPath);
    updateComicStatus({
      running: false,
      provider: manifest.provider,
      message: payload.pages.length ? `\u5DF2\u91CD\u751F\u6210\u9875\u9762\uFF1A${payload.pages.join(", ")}` : "\u5DF2\u5B8C\u6210\u9875\u9762\u91CD\u751F\u6210\u3002"
    });
  }).catch((error) => {
    updateComicStatus({
      running: false,
      message: error instanceof Error ? error.message : "\u9875\u9762\u91CD\u751F\u6210\u5931\u8D25\u3002"
    });
  });
  return {
    success: true,
    message: currentComicStatus.message,
    data: currentComicStatus
  };
}
async function mergeComicProjectPdf(payload) {
  return runComicStage({
    projectPath: payload.projectPath,
    stage: "pdf"
  });
}
var DEFAULT_COMIC_PREFERENCES, COMIC_STYLE_DESCRIPTIONS, COMIC_TONE_DESCRIPTIONS, COMIC_LAYOUT_PANEL_COUNT, NPX_COMMAND, COMIC_IMAGE_CONCURRENCY, currentComicStatus;
var init_comic_service = __esm({
  "electron/services/comic-service.ts"() {
    "use strict";
    init_app_paths();
    init_command();
    init_env_files();
    init_logger();
    DEFAULT_COMIC_PREFERENCES = {
      watermarkEnabled: false,
      watermarkContent: "",
      watermarkPosition: "bottom-right",
      preferredArt: "auto",
      preferredTone: "auto",
      preferredLayout: "auto",
      preferredAspect: "auto",
      language: "auto"
    };
    COMIC_STYLE_DESCRIPTIONS = {
      "ligne-claire": "Clean clear lines, flat colors, European educational comic feel.",
      manga: "Expressive manga style with crisp panels, strong emotion, and readable action.",
      realistic: "Realistic digital painting with period detail and cinematic lighting.",
      "ink-brush": "Chinese ink brush comic style with expressive strokes and ink wash atmosphere.",
      chalk: "Hand-drawn chalkboard illustration style with educational warmth."
    };
    COMIC_TONE_DESCRIPTIONS = {
      neutral: "Balanced, rational, educational.",
      warm: "Friendly, nostalgic, approachable.",
      dramatic: "High contrast, intense, and powerful.",
      romantic: "Soft, decorative, and emotionally tender.",
      energetic: "Dynamic, bright, and exciting.",
      vintage: "Historical, aged, and period-authentic.",
      action: "Fast-paced with motion and impact."
    };
    COMIC_LAYOUT_PANEL_COUNT = {
      standard: 4,
      cinematic: 3,
      dense: 6,
      splash: 1,
      mixed: 4,
      webtoon: 5
    };
    NPX_COMMAND = process.platform === "win32" ? "npx.cmd" : "npx";
    COMIC_IMAGE_CONCURRENCY = 10;
    currentComicStatus = createInitialComicStatus();
  }
});

// electron/.tmp-comic-images-smoke.ts
import { existsSync as existsSync3 } from "node:fs";
import { readdir as readdir2, rm } from "node:fs/promises";
import { app as app2 } from "electron";
async function sleep(ms) {
  return new Promise((resolve2) => setTimeout(resolve2, ms));
}
async function main() {
  await app2.whenReady();
  const {
    createComicProject: createComicProject2,
    runComicStage: runComicStage2,
    getComicProjectDetail: getComicProjectDetail2,
    getComicTaskStatus: getComicTaskStatus2
  } = await Promise.resolve().then(() => (init_comic_service(), comic_service_exports));
  const title = "codex-comic-images-smoke-test";
  const markdown = `# \u6F2B\u753B\u56FE\u7247\u6D4B\u8BD5\u6587\u7AE0

## \u7B2C\u4E00\u7AE0
\u8FD9\u662F\u4E00\u6BB5\u975E\u5E38\u77ED\u7684\u5185\u5BB9\uFF0C\u53EA\u7528\u6765\u9A8C\u8BC1\u5145\u503C\u540E\u56FE\u7247\u751F\u6210\u662F\u5426\u5DF2\u7ECF\u6062\u590D\u6B63\u5E38\u3002`;
  let projectPath = "";
  try {
    const created = await createComicProject2({
      markdown,
      title,
      provider: "grsai",
      art: "ligne-claire",
      tone: "neutral",
      layout: "standard",
      aspect: "3:4",
      language: "zh"
    });
    console.log("CREATE:", created.success, created.message);
    if (!created.success || !created.data) {
      process.exitCode = 1;
      return;
    }
    projectPath = created.data.projectPath;
    for (const stage of ["analysis", "storyboard", "prompts"]) {
      const result = await runComicStage2({ projectPath, stage, provider: "grsai" });
      console.log(stage.toUpperCase(), result.success, result.message);
      if (!result.success) {
        process.exitCode = 1;
        return;
      }
    }
    const start = await runComicStage2({ projectPath, stage: "images", provider: "grsai" });
    console.log("IMAGES_START:", start.success, start.message);
    if (!start.success) {
      process.exitCode = 1;
      return;
    }
    const deadline = Date.now() + 6 * 60 * 1e3;
    while (Date.now() < deadline) {
      const status = getComicTaskStatus2();
      console.log(
        "STATUS:",
        JSON.stringify({
          running: status.running,
          completed: status.completedPages,
          total: status.totalPages,
          success: status.successCount,
          failed: status.failureCount,
          current: status.currentTitle,
          concurrency: status.concurrency,
          message: status.message
        })
      );
      if (!status.running) break;
      await sleep(2e3);
    }
    const detail = await getComicProjectDetail2(projectPath);
    const imageFiles = existsSync3(projectPath) ? (await readdir2(projectPath)).filter((file) => file.endsWith(".png")) : [];
    console.log("DETAIL_OK:", detail.success);
    console.log("READY_PAGES:", detail.data?.pages.filter((page) => page.ready).length ?? 0);
    console.log("IMAGE_FILES:", imageFiles.join(", "));
  } finally {
    if (projectPath && existsSync3(projectPath)) {
      await rm(projectPath, { recursive: true, force: true });
      console.log("CLEANUP:", projectPath);
    }
    app2.exit(process.exitCode ?? 0);
  }
}
void main().catch((error) => {
  console.error("SMOKE_ERROR:", error);
  process.exitCode = 1;
  app2.exit(1);
});
