import { Injectable, Logger } from '@nestjs/common';
import { PagesService } from './pages.service';
import { FacebookCollector } from './facebook-collector';
import { TikTokCollector } from './tiktok-collector';
import { InstagramCollector } from './instagram-collector';

const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 5000;
const BATCH_SIZE = 5;
const TIKTOK_DELAY_MS = 3000;

@Injectable()
export class CollectorService {
    private readonly logger = new Logger(CollectorService.name);

    constructor(
        private readonly pagesService: PagesService,
        private readonly facebookCollector: FacebookCollector,
        private readonly tiktokCollector: TikTokCollector,
        private readonly instagramCollector: InstagramCollector,
    ) { }

    async collectDailyFacebook() {
        const activePages = await this.pagesService.findActive();
        const facebookPages = activePages.filter((p: any) => p.platform === 'facebook');

        const succeeded: string[] = [];
        const failed: string[] = [];

        for (let i = 0; i < facebookPages.length; i += BATCH_SIZE) {
            const batch = facebookPages.slice(i, i + BATCH_SIZE);
            const results = await Promise.all(batch.map((page) => this.collectPageWithRetry(page)));
            for (const result of results) {
                if (result.status === 'ok') succeeded.push(result.pageId);
                else failed.push(result.pageId);
            }
        }

        return { succeeded: succeeded.length, failed };
    }

    private async collectPageWithRetry(page: any, attempt: number = 1): Promise<{ pageId: string; status: 'ok' | 'error' }> {
        const pageId = page._id.toString();
        try {
            const profile = await this.facebookCollector.collectProfile(page);
            if (!profile) throw new Error('Collector devolvió null (sin credencial guardada o sin externalId)');

            await this.pagesService.recordSnapshot(pageId, {
                date: new Date().toISOString().slice(0, 10),
                followers: profile.followers,
                impressions: profile.impressions,
                reach: profile.reach,
                profileViews: profile.profileViews,
                engagedUsers: profile.engagedUsers,
                totalPosts: profile.totalPosts,
                source: 'api',
                status: 'ok',
            });

            const posts = await this.facebookCollector.collectPosts(page, new Date());

            for (const post of posts) {
                await this.pagesService.recordPost(pageId, {
                    platformPostId: post.platformPostId,
                    publishedAt: post.publishedAt,
                    impressions: post.impressions,
                    reach: post.reach,
                    views: post.views,
                    likes: post.likes,
                    comments: post.comments,
                    shares: post.shares,
                    saves: post.saves,
                    watchTimeAvg: post.watchTimeAvg,
                    description: post.description ?? null,
                    permalinkUrl: post.permalinkUrl ?? null,
                    source: 'api',
                    capturedAt: new Date(),
                });
            }

            await this.pagesService.update(pageId, {
                lastSyncStatus: 'ok',
                lastSyncAt: new Date(),
                lastSyncError: null,
            });

            return { pageId, status: 'ok' };
        } catch (error: any) {
            this.logger.error(`Error recolectando página ${pageId} (intento ${attempt}): ${error.message}`);
            if (attempt < MAX_ATTEMPTS) {
                await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
                return this.collectPageWithRetry(page, attempt + 1);
            }
            this.logger.error(`Página ${pageId} falló definitivamente tras ${attempt} intentos — sin snapshot para hoy`);
            await this.pagesService.update(pageId, {
                lastSyncStatus: 'error',
                lastSyncAt: new Date(),
                lastSyncError: error.message,
            });
            return { pageId, status: 'error' };
        }
    }

    async collectDailyInstagram() {
        const activePages = await this.pagesService.findActive();
        const instagramPages = activePages.filter((p: any) => p.platform === 'instagram');

        const succeeded: string[] = [];
        const failed: string[] = [];

        for (let i = 0; i < instagramPages.length; i += BATCH_SIZE) {
            const batch = instagramPages.slice(i, i + BATCH_SIZE);
            const results = await Promise.all(batch.map((page) => this.collectInstagramPageWithRetry(page)));
            for (const result of results) {
                if (result.status === 'ok') succeeded.push(result.pageId);
                else failed.push(result.pageId);
            }
        }

        return { succeeded: succeeded.length, failed };
    }

    private async collectInstagramPageWithRetry(page: any, attempt: number = 1): Promise<{ pageId: string; status: 'ok' | 'error' }> {
        const pageId = page._id.toString();
        try {
            const profile = await this.instagramCollector.collectProfile(page);
            if (!profile) throw new Error('Collector devolvió null (sin credencial guardada o sin externalId)');

            await this.pagesService.recordSnapshot(pageId, {
                date: new Date().toISOString().slice(0, 10),
                followers: profile.followers,
                impressions: profile.impressions,
                reach: profile.reach,
                profileViews: profile.profileViews,
                engagedUsers: profile.engagedUsers,
                totalPosts: profile.totalPosts,
                source: 'api',
                status: 'ok',
            });

            const posts = await this.instagramCollector.collectPosts(page, new Date());

            for (const post of posts) {
                await this.pagesService.recordPost(pageId, {
                    platformPostId: post.platformPostId,
                    publishedAt: post.publishedAt,
                    impressions: post.impressions,
                    reach: post.reach,
                    views: post.views,
                    likes: post.likes,
                    comments: post.comments,
                    shares: post.shares,
                    saves: post.saves,
                    watchTimeAvg: post.watchTimeAvg,
                    description: post.description ?? null,
                    permalinkUrl: post.permalinkUrl ?? null,
                    source: 'api',
                    capturedAt: new Date(),
                });
            }

            await this.pagesService.update(pageId, {
                lastSyncStatus: 'ok',
                lastSyncAt: new Date(),
                lastSyncError: null,
            });

            return { pageId, status: 'ok' };
        } catch (error: any) {
            this.logger.error(`Error recolectando página de Instagram ${pageId} (intento ${attempt}): ${error.message}`);
            if (attempt < MAX_ATTEMPTS) {
                await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
                return this.collectInstagramPageWithRetry(page, attempt + 1);
            }
            this.logger.error(`Página de Instagram ${pageId} falló definitivamente tras ${attempt} intentos — sin snapshot para hoy`);
            await this.pagesService.update(pageId, {
                lastSyncStatus: 'error',
                lastSyncAt: new Date(),
                lastSyncError: error.message,
            });
            return { pageId, status: 'error' };
        }
    }

    async collectDailyTikTok() {
        const activePages = await this.pagesService.findActive();
        const tiktokPages = activePages.filter((p: any) => p.platform === 'tiktok');

        const succeeded: string[] = [];
        const failed: string[] = [];
        let aborted = false;

        for (const page of tiktokPages) {
            const result = await this.collectTikTokPageWithRetry(page);
            if (result.status === 'ok') {
                succeeded.push(result.pageId);
            } else if (result.status === 'aborted') {
                aborted = true;
                break;
            } else {
                failed.push(result.pageId);
            }
            await new Promise((resolve) => setTimeout(resolve, TIKTOK_DELAY_MS));
        }

        return { succeeded: succeeded.length, failed, aborted };
    }

    private async collectTikTokPageWithRetry(page: any, attempt: number = 1): Promise<{ pageId: string; status: 'ok' | 'error' | 'aborted' }> {
        const pageId = page._id.toString();
        try {
            const profile = await this.tiktokCollector.collectProfile(page);
            if (!profile) throw new Error('Collector devolvió null');

            const posts = await this.tiktokCollector.collectPosts(page, new Date());

            await this.pagesService.recordSnapshot(pageId, {
                date: new Date().toISOString().slice(0, 10),
                followers: profile.followers,
                totalLikesProfile: profile.totalLikesProfile ?? null,
                impressions: profile.impressions,
                reach: profile.reach,
                profileViews: profile.profileViews,
                engagedUsers: profile.engagedUsers,
                totalPosts: profile.totalPosts,
                source: 'scraper_fallback',
                status: 'ok',
            });

            for (const post of posts) {
                await this.pagesService.recordPost(pageId, {
                    platformPostId: post.platformPostId,
                    publishedAt: post.publishedAt,
                    impressions: post.impressions,
                    reach: post.reach,
                    views: post.views,
                    likes: post.likes,
                    comments: post.comments,
                    shares: post.shares,
                    saves: post.saves,
                    watchTimeAvg: post.watchTimeAvg,
                    description: post.description ?? null,
                    source: 'scraper_fallback',
                    capturedAt: new Date(),
                });
            }

            await this.pagesService.update(pageId, {
                lastSyncStatus: 'ok',
                lastSyncAt: new Date(),
                lastSyncError: null,
            });

            return { pageId, status: 'ok' };
        } catch (error: any) {
            if (error.code === 'ECONNREFUSED') {
                this.logger.error(`Scraper de TikTok caído — cortando el loop (página ${pageId} y las siguientes quedan sin procesar)`);
                return { pageId, status: 'aborted' };
            }

            const httpStatus = error.response?.status;
            if (httpStatus === 404 || httpStatus === 429) {
                this.logger.error(`TikTok ${httpStatus === 404 ? 'perfil no encontrado' : 'bloqueó el scrape'} para página ${pageId} — sin reintento, sin snapshot`);
                await this.pagesService.update(pageId, {
                    lastSyncStatus: 'error',
                    lastSyncAt: new Date(),
                    lastSyncError: error.message,
                });
                return { pageId, status: 'error' };
            }

            this.logger.error(`Error recolectando TikTok página ${pageId} (intento ${attempt}): ${error.message}`);
            if (attempt < MAX_ATTEMPTS) {
                await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
                return this.collectTikTokPageWithRetry(page, attempt + 1);
            }
            this.logger.error(`Página TikTok ${pageId} falló definitivamente tras ${attempt} intentos — sin snapshot para hoy`);
            await this.pagesService.update(pageId, {
                lastSyncStatus: 'error',
                lastSyncAt: new Date(),
                lastSyncError: error.message,
            });
            return { pageId, status: 'error' };
        }
    }
}
