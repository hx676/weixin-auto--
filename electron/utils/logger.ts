const MAX_LOGS = 300

const logs: string[] = []

export function pushLog(scope: string, message: string) {
  const line = `[${new Date().toLocaleTimeString('zh-CN', { hour12: false })}] [${scope}] ${message}`
  logs.unshift(line)
  if (logs.length > MAX_LOGS) {
    logs.length = MAX_LOGS
  }
  console.log(line)
}

export function getRecentLogs() {
  return [...logs]
}
