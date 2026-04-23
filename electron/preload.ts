import { contextBridge, ipcRenderer } from 'electron'

import type { AppApi } from '../src/types/contracts'

const api: AppApi = {
  system: {
    getWorkspaceState: () => ipcRenderer.invoke('system:getWorkspaceState'),
    saveWorkspaceState: (state) => ipcRenderer.invoke('system:saveWorkspaceState', state),
    chooseMarkdownFile: () => ipcRenderer.invoke('system:chooseMarkdownFile'),
    chooseImageFile: () => ipcRenderer.invoke('system:chooseImageFile'),
    saveMarkdownFile: (payload) => ipcRenderer.invoke('system:saveMarkdownFile', payload),
    copyRichContent: (payload) => ipcRenderer.invoke('system:copyRichContent', payload),
    openExternal: (url) => ipcRenderer.invoke('system:openExternal', url),
    getRecentLogs: () => ipcRenderer.invoke('system:getRecentLogs'),
  },
  config: {
    getSnapshot: () => ipcRenderer.invoke('config:getSnapshot'),
    saveSection: (section, values) => ipcRenderer.invoke('config:saveSection', section, values),
  },
  fetcher: {
    getEnvironmentStatus: () => ipcRenderer.invoke('fetcher:getEnvironmentStatus'),
    fetchArticle: (payload) => ipcRenderer.invoke('fetcher:fetchArticle', payload),
  },
  illustration: {
    startTask: (payload) => ipcRenderer.invoke('illustration:startTask', payload),
    getStatus: () => ipcRenderer.invoke('illustration:getStatus'),
    retryFailed: () => ipcRenderer.invoke('illustration:retryFailed'),
    listGallery: (payload) => ipcRenderer.invoke('illustration:listGallery', payload),
    syncGalleryToMarkdown: (payload) => ipcRenderer.invoke('illustration:syncGalleryToMarkdown', payload),
  },
  publisher: {
    renderPreview: (payload) => ipcRenderer.invoke('publisher:renderPreview', payload),
    syncThemes: () => ipcRenderer.invoke('publisher:syncThemes'),
    checkIpAndMeta: (payload) => ipcRenderer.invoke('publisher:checkIpAndMeta', payload),
    publishDraft: (payload) => ipcRenderer.invoke('publisher:publishDraft', payload),
  },
  watch: {
    startService: () => ipcRenderer.invoke('watch:startService'),
    stopService: () => ipcRenderer.invoke('watch:stopService'),
    getServiceStatus: () => ipcRenderer.invoke('watch:getServiceStatus'),
    getLoginStatus: () => ipcRenderer.invoke('watch:getLoginStatus'),
    startLoginSession: () => ipcRenderer.invoke('watch:startLoginSession'),
    getLoginQrCode: () => ipcRenderer.invoke('watch:getLoginQrCode'),
    checkLoginScan: () => ipcRenderer.invoke('watch:checkLoginScan'),
    completeLogin: () => ipcRenderer.invoke('watch:completeLogin'),
    searchAccounts: (query) => ipcRenderer.invoke('watch:searchAccounts', query),
    listSubscriptions: () => ipcRenderer.invoke('watch:listSubscriptions'),
    addSubscription: (payload) => ipcRenderer.invoke('watch:addSubscription', payload),
    removeSubscription: (fakeid) => ipcRenderer.invoke('watch:removeSubscription', fakeid),
    listArticles: (payload) => ipcRenderer.invoke('watch:listArticles', payload),
    getArticleDetail: (url) => ipcRenderer.invoke('watch:getArticleDetail', url),
    triggerPoll: () => ipcRenderer.invoke('watch:triggerPoll'),
    getPollerStatus: () => ipcRenderer.invoke('watch:getPollerStatus'),
    exportSubscriptions: (format) => ipcRenderer.invoke('watch:exportSubscriptions', format),
  },
  comic: {
    getEnvironmentStatus: () => ipcRenderer.invoke('comic:getEnvironmentStatus'),
    getPreferences: () => ipcRenderer.invoke('comic:getPreferences'),
    savePreferences: (payload) => ipcRenderer.invoke('comic:savePreferences', payload),
    createProject: (payload) => ipcRenderer.invoke('comic:createProject', payload),
    runStage: (payload) => ipcRenderer.invoke('comic:runStage', payload),
    getStatus: () => ipcRenderer.invoke('comic:getStatus'),
    listProjects: () => ipcRenderer.invoke('comic:listProjects'),
    getProjectDetail: (projectPath) => ipcRenderer.invoke('comic:getProjectDetail', projectPath),
    importCharacterReference: (payload) => ipcRenderer.invoke('comic:importCharacterReference', payload),
    regeneratePages: (payload) => ipcRenderer.invoke('comic:regeneratePages', payload),
    mergePdf: (payload) => ipcRenderer.invoke('comic:mergePdf', payload),
  },
}

contextBridge.exposeInMainWorld('appApi', api)
