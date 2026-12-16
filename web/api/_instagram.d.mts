export function createInstagramService(options?: Record<string, unknown>): {
  status(): { configured: boolean; missing: string[]; account: string }
  publishEvent(input: {
    event: Record<string, unknown>
    caption: string
    readTextFile: (rel: string) => Promise<string | null>
  }): Promise<Record<string, unknown>>
}
