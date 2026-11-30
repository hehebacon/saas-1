import { createSession, database, json, passwordHash, requestBody, sessionCookie, type PagesFunction, type UserRow } from './_shared'

type LoginRow = UserRow & { password_hash: string; password_salt: string }

export const onRequestPost: PagesFunction = async context => {
  try {
    const db = database(context)
    if (!db) return json({ error: 'D1 chưa được cấu hình. Kiểm tra binding DB trong Pages Settings.' }, 503)

    const body = await requestBody(context.request)
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
    const password = typeof body?.password === 'string' ? body.password : ''
    if (!email || !password) return json({ error: 'Vui lòng nhập email và mật khẩu.' }, 400)

    const user = await db.prepare('SELECT id, email, display_name, password_hash, password_salt FROM users WHERE email = ?')
      .bind(email).first<LoginRow>()
    if (!user) return json({ error: 'Email hoặc mật khẩu không chính xác.' }, 401)

    const candidate = await passwordHash(password, user.password_salt)
    if (candidate !== user.password_hash) return json({ error: 'Email hoặc mật khẩu không chính xác.' }, 401)

    const token = await createSession(db, user.id)
    return json({ user: { id: user.id, email: user.email, name: user.display_name } }, 200, { 'set-cookie': sessionCookie(token) })
  } catch (error) {
    console.error('[auth/login] Request failed:', error)
    return json({ error: 'Không thể đăng nhập. Kiểm tra bảng users/sessions và Cloudflare Function Logs.' }, 500)
  }
}
