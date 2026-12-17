import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { PageInsightsCollector, CollectedProfile, CollectedPost } from './page-insights-collector';
import { Page } from './page.schema';
import { extractTikTokUsername } from './tiktok-username.util';
import { getWithTimeout } from './http-with-timeout.util';

const REQUEST_TIMEOUT_MS = 60000;

@Injectable()
export class TikTokCollector implements PageInsightsCollector {
    constructor(
        private readonly httpService: HttpService,
        private readonly configService: ConfigService,
    ) { }

    async collectProfile(page: Page): Promise<CollectedProfile | null> {
        const scraperUrl = this.configService.get<string>('SCRAPER_API_URL');
        const username = extractTikTokUsername(page.handleOrUrl);

        const { data } = await getWithTimeout(
            this.httpService,
            `${scraperUrl}/tiktok/profile/${username}`,
            {},
            REQUEST_TIMEOUT_MS,
        );

        return {
            followers: data.followers,
            totalLikesProfile: data.likes_total ?? null,
            impressions: null,
            reach: null,
            profileViews: null,
            engagedUsers: null,
            totalPosts: null,
        };
    }

    async collectPosts(page: Page, _since: Date): Promise<CollectedPost[]> {
        const scraperUrl = this.configService.get<string>('SCRAPER_API_URL');
        const username = extractTikTokUsername(page.handleOrUrl);

        const { data } = await getWithTimeout(
            this.httpService,
            `${scraperUrl}/tiktok/profile/${username}/videos`,
            { params: { limit: 10 } },
            REQUEST_TIMEOUT_MS,
        );

        return (data.videos ?? []).map((v: any) => ({
            platformPostId: v.video_id,
            publishedAt: new Date(v.published_at),
            impressions: null,
            reach: null,
            views: v.views ?? null,
            likes: v.likes ?? null,
            comments: v.comments ?? null,
            shares: v.shares ?? null,
            saves: null,
            watchTimeAvg: null,
            description: v.description ?? null,
            permalinkUrl: `https://www.tiktok.com/@${username}/video/${v.video_id}`,
        }));
    }
}
