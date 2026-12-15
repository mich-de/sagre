export function createAdminHandler(options: Record<string, unknown>): (
  req: import('node:http').IncomingMessage,
  res: import('node:http').ServerResponse,
) => Promise<void>
