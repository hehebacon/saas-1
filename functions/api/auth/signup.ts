import { createSession, database, json, newId, passwordHash, randomSalt, requestBody, sessionCookie, type PagesFunction } from './_shared'

export const onRequestPost: PagesFunction = async context => {
  try {
    const db = database(context)
    if (!db) return json({ error: 'D1 chưa được cấu hình. Kiểm tra binding DB trong Pages Settings.' }, 503)

    const body = await requestBody(context.request)
    const name = typeof body?.name === 'string' ? body.name.trim() : ''
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
    const password = typeof body?.password === 'string' ? body.password : ''

    if (name.length < 2 || name.length > 50) return json({ error: 'Tên hiển thị cần từ 2 đến 50 ký tự.' }, 400)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return json({ error: 'Email chưa hợp lệ.' }, 400)
    if (password.length < 10 || password.length > 128) return json({ error: 'Mật khẩu cần từ 10 đến 128 ký tự.' }, 400)

    const existing = await db.prepare('SELECT id FROM users WHERE email = ?').bind(email).first<{ id: string }>()
    if (existing) return json({ error: 'Email này đã được đăng ký. Hãy đăng nhập.' }, 409)

    const salt = randomSalt()
    const hash = await passwordHash(password, salt)
    const id = newId()

    try {
      await db.prepare('INSERT INTO users (id, email, display_name, password_hash, password_salt) VALUES (?, ?, ?, ?, ?)')
        .bind(id, email, name, hash, salt).run()
    } catch (error) {
      const message = error instanceof Error ? error.message : ''
      if (message.toLowerCase().includes('unique')) return json({ error: 'Email này đã được đăng ký.' }, 409)
      throw error
    }

    const token = await createSession(db, id)
    return json({ user: { id, email, name } }, 201, { 'set-cookie': sessionCookie(token) })
  } catch (error) {
    console.error('[auth/signup] Request failed:', error)
    return json({ error: 'Không thể tạo tài khoản. Kiểm tra bảng users/sessions và Cloudflare Function Logs.' }, 500)
  }
}
