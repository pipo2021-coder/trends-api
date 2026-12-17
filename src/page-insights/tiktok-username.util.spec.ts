import { extractTikTokUsername } from './tiktok-username.util';

describe('extractTikTokUsername', () => {
    it('extracts the username when the URL has a query string', () => {
        expect(extractTikTokUsername('https://www.tiktok.com/@soy.pacenobo?_r=1&_t=ZS-97fhigzBr2D')).toBe('soy.pacenobo');
    });

    it('extracts the username when the URL has no query string', () => {
        expect(extractTikTokUsername('https://www.tiktok.com/@soypacenobolivia')).toBe('soypacenobolivia');
    });

    it('extracts a username containing dots', () => {
        expect(extractTikTokUsername('https://www.tiktok.com/@radar.illimani?_r=1&_t=ZS-97gBfshNzTY')).toBe('radar.illimani');
    });

    it('throws when the URL is not a TikTok profile URL', () => {
        expect(() => extractTikTokUsername('https://www.facebook.com/somepage')).toThrow();
    });
});
