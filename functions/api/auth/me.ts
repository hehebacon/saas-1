import { currentUser, database, json, type PagesFunction } from './_shared'

export const onRequestGet: PagesFunction = async context => {
  try {
    const db = database(context)
    if (!db) return json({ error: 'D1 chưa được cấu hình.' }, 503)
    const user = await currentUser(context.request, db)
    if (!user) return json({ user: null }, 401)
    return json({ user: { id: user.id, email: user.email, name: user.display_name } })
  } catch (error) {
    console.error('[auth/me] Request failed:', error)
    return json({ error: 'Không thể kiểm tra phiên đăng nhập. Hãy xem Cloudflare Function Logs.' }, 500)
  }
}
