// Web Push senza dipendenze: VAPID (RFC 8292) + cifratura aes128gcm
// (RFC 8291) con la crypto nativa di Node. Chiavi da variabili d'ambiente
// Vercel: VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY (base64url, chiave pubblica
// raw 65 byte, privata raw 32 byte) e VAPID_SUBJECT (mailto:…).
import {
  createCipheriv, createECDH, createHmac, createPrivateKey, createSign, hkdfSync, randomBytes,
} from 'node:crypto'

const b64url = (buf) => Buffer.from(buf).toString('base64url')
const fromB64url = (value) => Buffer.from(String(value || ''), 'base64url')

export function vapidKeys() {
  const publicKey = process.env.VAPID_PUBLIC_KEY || ''
  const privateKey = process.env.VAPID_PRIVATE_KEY || ''
  const subject = process.env.VAPID_SUBJECT || 'mailto:mic.deangelis@gmail.com'
  if (fromB64url(publicKey).length !== 65 || fromB64url(privateKey).length !== 32) return null
  return { publicKey, privateKey, subject }
}

function vapidJwt(endpoint, keys) {
  const pub = fromB64url(keys.publicKey)
  const header = b64url(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))
  const claims = b64url(JSON.stringify({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: keys.subject,
  }))
  const signingInput = `${header}.${claims}`
  const key = createPrivateKey({
    key: {
      kty: 'EC', crv: 'P-256',
      x: b64url(pub.subarray(1, 33)),
      y: b64url(pub.subarray(33, 65)),
      d: keys.privateKey,
    },
    format: 'jwk',
  })
  const signature = createSign('sha256').update(signingInput).sign({ key, dsaEncoding: 'ieee-p1363' })
  return `${signingInput}.${b64url(signature)}`
}

function encryptPayload(subscription, plaintext) {
  const uaPublic = fromB64url(subscription.keys?.p256dh)
  const authSecret = fromB64url(subscription.keys?.auth)
  if (uaPublic.length !== 65 || authSecret.length < 16) throw new Error('subscription keys invalid')
  const ecdh = createECDH('prime256v1')
  const asPublic = ecdh.generateKeys()
  const shared = ecdh.computeSecret(uaPublic)
  const info = Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic])
  const ikm = Buffer.from(hkdfSync('sha256', shared, authSecret, info, 32))
  const salt = randomBytes(16)
  const cek = Buffer.from(hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16))
  const nonce = Buffer.from(hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12))
  const cipher = createCipheriv('aes-128-gcm', cek, nonce)
  const ciphertext = Buffer.concat([
    cipher.update(Buffer.concat([Buffer.from(plaintext), Buffer.from([2])])),
    cipher.final(),
    cipher.getAuthTag(),
  ])
  const rs = Buffer.alloc(4)
  rs.writeUInt32BE(4096)
  return Buffer.concat([salt, rs, Buffer.from([asPublic.length]), asPublic, ciphertext])
}

/** Invia una notifica; ritorna lo status HTTP del push service. */
export async function sendPush(subscription, payload, keys) {
  const body = encryptPayload(subscription, JSON.stringify(payload))
  const res = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      authorization: `vapid t=${vapidJwt(subscription.endpoint, keys)}, k=${keys.publicKey}`,
      'content-encoding': 'aes128gcm',
      'content-type': 'application/octet-stream',
      ttl: '86400',
      urgency: 'normal',
    },
    body,
  })
  return res.status
}

export function timingSafeEqualText(a, b) {
  const left = createHmac('sha256', 'yammit').update(String(a || '')).digest()
  const right = createHmac('sha256', 'yammit').update(String(b || '')).digest()
  return left.equals(right)
}
