import { createSession, database, json, newId, passwordHash, randomSalt, requestBody, sessionCookie, type PagesFunction } from './_shared'

export const onRequestPost: PagesFunction = async context => {
  const db = database(context)
  let createdUserId: string | null = null

  try {
    if (!db) return json({ error: 'D1 chưa được gắn vào Pages Function. Vào Settings → Bindings, thêm D1 database với Variable name là DB.' }, 503)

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
      createdUserId = id
    } catch (error) {
      const message = error instanceof Error ? error.message : ''
      if (message.toLowerCase().includes('unique')) return json({ error: 'Email này đã được đăng ký. Hãy đăng nhập.' }, 409)
      throw error
    }

    // Create the session only after the user row exists. If this fails, remove
    // the just-created user so a failed signup cannot leave a locked duplicate.
    const token = await createSession(db, id)
    return json({ user: { id, email, name } }, 201, { 'set-cookie': sessionCookie(token) })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('[auth/signup] Request failed:', error)

    // Best-effort rollback prevents a user row being stranded when sessions
    // is missing or session creation fails.
    if (db && createdUserId) {
      try {
        await db.prepare('DELETE FROM users WHERE id = ?').bind(createdUserId).run()
      } catch (rollbackError) {
        console.error('[auth/signup] Rollback failed:', rollbackError)
      }
    }

    const lower = message.toLowerCase()
    if (lower.includes('no such table') && lower.includes('users')) {
      return json({ error: 'D1 thiếu bảng users. Hãy chạy migration migrations/0002_auth.sql trong D1 Console của database robotichub.' }, 503)
    }
    if (lower.includes('no such table') && lower.includes('sessions')) {
      return json({ error: 'D1 thiếu bảng sessions. Hãy chạy migration migrations/0002_auth.sql trong D1 Console của database robotichub.' }, 503)
    }
    if (lower.includes('no such column')) {
      return json({ error: 'Cấu trúc bảng D1 chưa đúng phiên bản hiện tại. Hãy chạy lại migration xác thực và gửi tui tên cột bị thiếu trong Function Logs.' }, 503)
    }
    // Temporary diagnostic for the MVP: expose only the database/runtime error message,
    // never the submitted password, session token, or request body.
    return json({
      error: 'Không thể tạo tài khoản do lỗi máy chủ.',
      diagnostic: message.slice(0, 240),
    }, 500)
  }
}
