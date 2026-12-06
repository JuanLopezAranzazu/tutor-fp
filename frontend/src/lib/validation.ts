export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
export const EMAIL_MAX = 254
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 64

export function validateEmail(value: string): string | null {
  const v = value.trim()
  if (!EMAIL_RE.test(v) || v.length > EMAIL_MAX) return "Escribe un correo válido."
  return null
}

export function validatePassword(value: string): string | null {
  if (value.length < PASSWORD_MIN || value.length > PASSWORD_MAX)
    return `Usa entre ${PASSWORD_MIN} y ${PASSWORD_MAX} caracteres.`
  return null
}
