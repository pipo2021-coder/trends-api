import { of, NEVER } from 'rxjs';
import { getWithTimeout } from './http-with-timeout.util';

describe('getWithTimeout', () => {
    it('resolves normally when the request completes before the timeout', async () => {
        const httpService: any = { get: () => of({ data: { ok: true } }) };
        const result = await getWithTimeout(httpService, 'http://example.com', {}, 1000);
        expect(result.data).toEqual({ ok: true });
    });

    it('rejects when the request never resolves within the timeout, even if the underlying call ignores the abort signal', async () => {
        const httpService: any = { get: () => NEVER };
        await expect(getWithTimeout(httpService, 'http://example.com', {}, 50)).rejects.toThrow('Timeout de 50ms superado en GET http://example.com');
    });

    it('passes params through and attaches an AbortSignal to the request config', async () => {
        let receivedConfig: any;
        const httpService: any = {
            get: (_url: string, config: any) => {
                receivedConfig = config;
                return of({ data: {} });
            },
        };
        await getWithTimeout(httpService, 'http://example.com', { params: { a: 1 } }, 1000);
        expect(receivedConfig.params).toEqual({ a: 1 });
        expect(receivedConfig.signal).toBeInstanceOf(AbortSignal);
    });
});
