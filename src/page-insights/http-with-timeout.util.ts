import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

export async function getWithTimeout<T = any>(
    httpService: HttpService,
    url: string,
    config: any,
    timeoutMs: number,
): Promise<{ data: T }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const requestPromise = firstValueFrom(
        httpService.get(url, { ...config, signal: controller.signal }),
    );
    requestPromise.catch(() => { });

    const timeoutPromise = new Promise<never>((_, reject) => {
        controller.signal.addEventListener('abort', () => {
            reject(new Error(`Timeout de ${timeoutMs}ms superado en GET ${url}`));
        });
    });

    try {
        return await Promise.race([requestPromise, timeoutPromise]);
    } finally {
        clearTimeout(timer);
    }
}
