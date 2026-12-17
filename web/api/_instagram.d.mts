export function createInstagramService(options?: Record<string, unknown>): {
  status(): { configured: boolean; missing: string[]; account: string }
  previewEvent(input: {
    event: Record<string, unknown>
    readTextFile: (rel: string) => Promise<string | null>
  }): Promise<Record<string, unknown>>
  publishEvent(input: {
    event: Record<string, unknown>
    caption: string
    readTextFile: (rel: string) => Promise<string | null>
  }): Promise<Record<string, unknown>>
}
