export type D1Statement = {
  bind: (...values: unknown[]) => D1Statement
  first: <T = Record<string, unknown>>() => Promise<T | null>
  all: <T = Record<string, unknown>>() => Promise<{ results?: T[] }>
  run: () => Promise<{ success: boolean }>
}
export type D1Database = { prepare: (query: string) => D1Statement }
export type AuthEnv = { DB?: D1Database }
export type AuthContext = { request: Request; env: AuthEnv }
export type PagesFunction = (context: AuthContext) => Promise<Response>

export type UserRow = { id: string; email: string; display_name: string }
export const SESSION_COOKIE = 'rh_session'
export const SESSION_SECONDS = 60 * 60 * 24 * 30

export function json(data: unknown, status = 200, headers: HeadersInit = {}) {
  const responseHeaders = new Headers(headers)
  responseHeaders.set('content-type', 'application/json; charset=utf-8')
  responseHeaders.set('cache-control', 'no-store')
  return new Response(JSON.stringify(data), { status, headers: responseHeaders })
}

export function database(context: AuthContext): D1Database | null {
  return context.env.DB ?? null
}

export function readCookie(request: Request, name: string): string | null {
  const cookie = request.headers.get('cookie') ?? ''
  for (const item of cookie.split(';')) {
    const index = item.indexOf('=')
    if (index < 0) continue
    if (item.slice(0, index).trim() === name) return decodeURIComponent(item.slice(index + 1).trim())
  }
  return null
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export function randomToken(bytes = 32): string {
  const value = new Uint8Array(bytes)
  crypto.getRandomValues(value)
  return toBase64Url(value)
}

export async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return toBase64Url(new Uint8Array(digest))
}

export async function passwordHash(password: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: Uint8Array.from(atob(salt), c => c.charCodeAt(0)), iterations: 100000, hash: 'SHA-256' },
    key,
    256,
  )
  return toBase64Url(new Uint8Array(bits))
}

export function randomSalt(): string {
  const value = new Uint8Array(16)
  crypto.getRandomValues(value)
  let binary = ''
  for (const byte of value) binary += String.fromCharCode(byte)
  return btoa(binary)
}

export async function createSession(db: D1Database, userId: string): Promise<string> {
  const token = randomToken()
  const tokenHash = await sha256(token)
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_SECONDS
  await db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(tokenHash, userId, expiresAt).run()
  return token
}

export function sessionCookie(token: string): string {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_SECONDS}`
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`
}

export async function currentUser(request: Request, db: D1Database): Promise<UserRow | null> {
  const token = readCookie(request, SESSION_COOKIE)
  if (!token) return null
  const tokenHash = await sha256(token)
  const row = await db.prepare(
    'SELECT users.id, users.email, users.display_name FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.token_hash = ? AND sessions.expires_at > ?',
  ).bind(tokenHash, Math.floor(Date.now() / 1000)).first<UserRow>()
  return row ?? null
}

export async function requestBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const value = await request.json()
    return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null
  } catch {
    return null
  }
}

export function newId(): string {
  return crypto.randomUUID()
}
