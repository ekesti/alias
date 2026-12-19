const ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => ESCAPE_MAP[ch] ?? ch)
}

export function renderTemplate(
  template: string,
  values: Readonly<Record<string, string>>,
): string {
  const withRaw = template.replace(
    /\{\{\{([a-zA-Z0-9_]+)\}\}\}/g,
    (_, key: string) => {
      const value = values[key]
      if (value === undefined) {
        throw new Error(`Missing raw template key: ${key}`)
      }
      return value
    },
  )
  return withRaw.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, key: string) => {
    const value = values[key]
    if (value === undefined) {
      throw new Error(`Missing template key: ${key}`)
    }
    return escapeHtml(value)
  })
}
