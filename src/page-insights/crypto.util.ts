import * as crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const KEY_LENGTH = 32;

function resolveKey(key?: Buffer): Buffer {
    const resolved = key ?? Buffer.from(process.env.CREDENTIALS_ENCRYPTION_KEY || '', 'hex');
    if (resolved.length !== KEY_LENGTH) {
        throw new Error(`CREDENTIALS_ENCRYPTION_KEY debe ser una clave de ${KEY_LENGTH} bytes (${KEY_LENGTH * 2} caracteres hex).`);
    }
    return resolved;
}

export function encrypt(plaintext: string, key?: Buffer): string {
    const resolvedKey = resolveKey(key);
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, resolvedKey, iv);
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return `${iv.toString('hex')}:${authTag.toString('hex')}:${ciphertext.toString('hex')}`;
}

export function decrypt(payload: string, key?: Buffer): string {
    const resolvedKey = resolveKey(key);
    const [ivHex, authTagHex, ciphertextHex] = payload.split(':');
    if (!ivHex || !authTagHex || !ciphertextHex) {
        throw new Error('Formato de payload cifrado inválido.');
    }
    const decipher = crypto.createDecipheriv(ALGORITHM, resolvedKey, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
    const plaintext = Buffer.concat([decipher.update(Buffer.from(ciphertextHex, 'hex')), decipher.final()]);
    return plaintext.toString('utf8');
}
