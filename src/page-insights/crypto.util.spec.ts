import { encrypt, decrypt } from './crypto.util';

const TEST_KEY = Buffer.from('0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef', 'hex');
const OTHER_KEY = Buffer.from('fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210', 'hex');

function flipFirstChar(hex: string): string {
    return (hex[0] === 'a' ? 'b' : 'a') + hex.slice(1);
}

describe('crypto.util', () => {
    it('round-trips a plaintext string through encrypt/decrypt', () => {
        const ciphertext = encrypt('my-secret-token', TEST_KEY);
        expect(decrypt(ciphertext, TEST_KEY)).toBe('my-secret-token');
    });

    it('produces a different ciphertext each time because the IV is random', () => {
        const first = encrypt('same-plaintext', TEST_KEY);
        const second = encrypt('same-plaintext', TEST_KEY);
        expect(first).not.toBe(second);
        const [ivA] = first.split(':');
        const [ivB] = second.split(':');
        expect(ivA).not.toBe(ivB);
    });

    it('throws when the auth tag has been tampered with', () => {
        const ciphertext = encrypt('my-secret-token', TEST_KEY);
        const [iv, authTag, data] = ciphertext.split(':');
        const tampered = `${iv}:${flipFirstChar(authTag)}:${data}`;
        expect(() => decrypt(tampered, TEST_KEY)).toThrow();
    });

    it('throws when decrypting with the wrong key', () => {
        const ciphertext = encrypt('my-secret-token', TEST_KEY);
        expect(() => decrypt(ciphertext, OTHER_KEY)).toThrow();
    });

    it('throws when the key is not exactly 32 bytes', () => {
        const shortKey = Buffer.from('deadbeef', 'hex');
        expect(() => encrypt('anything', shortKey)).toThrow();
    });
});
