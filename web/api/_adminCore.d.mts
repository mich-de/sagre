export class AdminError extends Error {
  status: number
  constructor(message: string, status?: number)
}
