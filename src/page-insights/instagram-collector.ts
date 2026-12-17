import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { PageInsightsCollector, CollectedProfile, CollectedPost } from './page-insights-collector';
import { Page } from './page.schema';
import { PagesService } from './pages.service';
import { PlatformCredentialsService } from './platform-credentials.service';
import { getWithTimeout } from './http-with-timeout.util';

const GRAPH_API_BASE = 'https://graph.facebook.com/v25.0';
const REQUEST_TIMEOUT_MS = 60000;
const MEDIA_LIMIT = 10;

@Injectable()
export class InstagramCollector implements PageInsightsCollector {
    constructor(
        private readonly httpService: HttpService,
        private readonly pagesService: PagesService,
        private readonly platformCredentialsService: PlatformCredentialsService,
    ) { }

    private async resolveFacebookAccessToken(page: Page): Promise<string | null> {
        const siblingPages = await this.pagesService.findByMediaOutletId((page as any).mediaOutletId.toString());
        const facebookPage = (siblingPages as any[]).find((p) => p.platform === 'facebook');
        if (!facebookPage) return null;
        return this.platformCredentialsService.getDecryptedToken(facebookPage._id.toString(), 'facebook');
    }

    async collectProfile(page: Page): Promise<CollectedProfile | null> {
        if (!page.externalId) return null;

        const accessToken = await this.resolveFacebookAccessToken(page);
        if (!accessToken) return null;

        const { data: profile } = await getWithTimeout(
            this.httpService,
            `${GRAPH_API_BASE}/${page.externalId}`,
            { params: { fields: 'followers_count,media_count', access_token: accessToken } },
            REQUEST_TIMEOUT_MS,
        );

        return {
            followers: profile.followers_count,
            impressions: null,
            reach: null,
            profileViews: null,
            engagedUsers: null,
            totalPosts: profile.media_count ?? null,
        };
    }

    async collectPosts(page: Page, _since: Date): Promise<CollectedPost[]> {
        if (!page.externalId) return [];

        const accessToken = await this.resolveFacebookAccessToken(page);
        if (!accessToken) return [];

        const { data } = await getWithTimeout(
            this.httpService,
            `${GRAPH_API_BASE}/${page.externalId}/media`,
            {
                params: {
                    fields: 'id,caption,timestamp,media_type,permalink,like_count,comments_count',
                    limit: MEDIA_LIMIT,
                    access_token: accessToken,
                },
            },
            REQUEST_TIMEOUT_MS,
        );

        return (data.data ?? []).map((media: any) => ({
            platformPostId: media.id,
            publishedAt: new Date(media.timestamp),
            impressions: null,
            reach: null,
            views: null,
            likes: media.like_count ?? null,
            comments: media.comments_count ?? null,
            shares: null,
            saves: null,
            watchTimeAvg: null,
            description: media.caption ?? null,
            permalinkUrl: media.permalink ?? null,
        }));
    }
}
