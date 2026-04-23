import { useState } from 'react'

import type { FetchedArticle, WorkspaceState } from '../../types/contracts'

interface UseFetcherWorkspaceArgs {
  updateWorkspace: (patch: Partial<WorkspaceState>) => void
}

export function useFetcherWorkspace({ updateWorkspace }: UseFetcherWorkspaceArgs) {
  const [fetcherStatus, setFetcherStatus] = useState('')
  const [fetchUrl, setFetchUrl] = useState('')
  const [maxChars, setMaxChars] = useState(30000)
  const [fetching, setFetching] = useState(false)
  const [fetchedArticle, setFetchedArticle] = useState<FetchedArticle | null>(null)

  const runFetcher = async () => {
    if (!fetchUrl.trim()) {
      setFetcherStatus('请先输入文章 URL。')
      return
    }

    setFetching(true)
    const result = await window.appApi.fetcher.fetchArticle({
      url: fetchUrl.trim(),
      maxChars,
    })
    setFetching(false)
    setFetcherStatus(result.message)
    if (result.success && result.data) {
      setFetchedArticle(result.data)
    }
  }

  const importFetchedArticle = () => {
    if (!fetchedArticle) return
    updateWorkspace({
      markdown: fetchedArticle.markdown,
      title: fetchedArticle.title,
      cover: fetchedArticle.coverUrl,
      sourceUrl: fetchedArticle.sourceUrl,
      activeTab: 'publisher',
    })
  }

  const exportFetchedMarkdown = async () => {
    if (!fetchedArticle) return
    await window.appApi.system.saveMarkdownFile({
      suggestedName: `${fetchedArticle.title || 'article'}.md`,
      content: fetchedArticle.markdown,
    })
  }

  return {
    fetcherStatus,
    fetchUrl,
    maxChars,
    fetching,
    fetchedArticle,
    setFetcherStatus,
    setFetchUrl,
    setMaxChars,
    runFetcher,
    importFetchedArticle,
    exportFetchedMarkdown,
  }
}
