import { useState, useEffect, useCallback } from 'react'

// 主题模式类型：dark 深色 / light 亮色
type ThemeMode = 'dark' | 'light'

// localStorage key 常量
const STORAGE_KEY = 'app-theme-mode'

/**
 * 全局主题模式 Hook
 * - 从 localStorage 读取用户的偏好并持久化
 * - 默认使用 dark 深色模式
 */
export function useThemeMode() {
  const [mode, setMode] = useState<ThemeMode>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY) // 读取本地缓存
      return stored === 'light' ? 'light' : 'dark' // 默认 dark
    } catch {
      return 'dark'
    }
  })

  // 每次 mode 变化时同步写入 localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, mode)
    } catch {
      // 静默忽略写入失败
    }
  }, [mode])

  // 切换函数
  const toggle = useCallback(() => {
    setMode((prev) => (prev === 'dark' ? 'light' : 'dark'))
  }, [])

  return { mode, toggle, isDark: mode === 'dark' } as const
}
