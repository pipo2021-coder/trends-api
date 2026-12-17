export function extractTikTokUsername(url: string): string {
    const match = url.match(/tiktok\.com\/@([^/?]+)/);
    if (!match) {
        throw new Error(`No se pudo extraer el username de TikTok desde: ${url}`);
    }
    return match[1];
}
