import 'server-only'
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'

const SCRYPT_PARAMS = {
  N: 16384,
  r: 8,
  p: 1,
  dkLen: 64
} as const

function deriveKey(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password.normalize('NFKC'),
      salt,
      SCRYPT_PARAMS.dkLen,
      {
        N: SCRYPT_PARAMS.N,
        r: SCRYPT_PARAMS.r,
        p: SCRYPT_PARAMS.p,
        maxmem: 128 * SCRYPT_PARAMS.N * SCRYPT_PARAMS.r * 2
      },
      (err, derivedKey) => {
        if (err) {
          reject(err)
          return
        }
        resolve(derivedKey)
      }
    )
  })
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex')
  const key = await deriveKey(password, salt)
  return `${salt}:${key.toString('hex')}`
}

export async function verifyPassword(data: { hash: string; password: string }): Promise<boolean> {
  const parts = data.hash.split(':')
  if (parts.length !== 2) {
    return false
  }
  const [salt, keyHex] = parts
  if (!salt || !keyHex || keyHex.length !== SCRYPT_PARAMS.dkLen * 2) {
    return false
  }
  const derived = await deriveKey(data.password, salt)
  const actual = Buffer.from(derived.toString('hex'), 'utf8')
  const expected = Buffer.from(keyHex, 'utf8')
  if (actual.byteLength !== expected.byteLength) {
    return false
  }
  return timingSafeEqual(actual, expected)
}
