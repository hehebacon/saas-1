import { database, json, readCookie, SESSION_COOKIE, clearSessionCookie, sha256, type PagesFunction } from './_shared'

export const onRequestPost: PagesFunction = async context => {
  const db = database(context)
  const token = readCookie(context.request, SESSION_COOKIE)
  if (db && token) {
    const tokenHash = await sha256(token)
    await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run()
  }
  return json({ ok: true }, 200, { 'set-cookie': clearSessionCookie() })
}
