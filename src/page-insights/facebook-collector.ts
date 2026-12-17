import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { PageInsightsCollector, CollectedProfile, CollectedPost } from './page-insights-collector';
import { Page } from './page.schema';
import { PlatformCredentialsService } from './platform-credentials.service';
import { getWithTimeout } from './http-with-timeout.util';

const GRAPH_API_BASE = 'https://graph.facebook.com/v25.0';
const REQUEST_TIMEOUT_MS = 60000;
const POSTS_LIMIT = 10;

@Injectable()
export class FacebookCollector implements PageInsightsCollector {
    constructor(
        private readonly httpService: HttpService,
        private readonly platformCredentialsService: PlatformCredentialsService,
    ) { }

    async collectProfile(page: Page): Promise<CollectedProfile | null> {
        const pageId = (page as any)._id.toString();
        if (!page.externalId) return null;

        const accessToken = await this.platformCredentialsService.getDecryptedToken(pageId, 'facebook');
        if (!accessToken) return null;

        const { data: profile } = await getWithTimeout(
            this.httpService,
            `${GRAPH_API_BASE}/${page.externalId}`,
            { params: { fields: 'followers_count', access_token: accessToken } },
            REQUEST_TIMEOUT_MS,
        );

        const { data: insights } = await getWithTimeout(
            this.httpService,
            `${GRAPH_API_BASE}/${page.externalId}/insights`,
            { params: { metric: 'page_post_engagements,page_views_total', period: 'day', access_token: accessToken } },
            REQUEST_TIMEOUT_MS,
        );

        const metricValue = (name: string): number | null => {
            const entry = (insights.data ?? []).find((d: any) => d.name === name);
            const latest = entry?.values?.[entry.values.length - 1]?.value;
            return typeof latest === 'number' ? latest : null;
        };

        return {
            followers: profile.followers_count,
            impressions: metricValue('page_views_total'),
            engagedUsers: metricValue('page_post_engagements'),
            reach: null,
            profileViews: null,
            totalPosts: null,
        };
    }

    async collectPosts(page: Page, _since: Date): Promise<CollectedPost[]> {
        const pageId = (page as any)._id.toString();
        if (!page.externalId) return [];

        const accessToken = await this.platformCredentialsService.getDecryptedToken(pageId, 'facebook');
        if (!accessToken) return [];

        const { data: postsData } = await getWithTimeout(
            this.httpService,
            `${GRAPH_API_BASE}/${page.externalId}/posts`,
            {
                params: {
                    fields: 'id,message,created_time,permalink_url,shares,reactions.summary(true),comments.summary(true)',
                    limit: POSTS_LIMIT,
                    access_token: accessToken,
                },
            },
            REQUEST_TIMEOUT_MS,
        );

        const { data: videosData } = await getWithTimeout(
            this.httpService,
            `${GRAPH_API_BASE}/${page.externalId}/videos`,
            { params: { fields: 'id,created_time,views', limit: POSTS_LIMIT, access_token: accessToken } },
            REQUEST_TIMEOUT_MS,
        );

        const viewsByVideoId = new Map<string, number>();
        for (const video of videosData.data ?? []) {
            if (typeof video.views === 'number') viewsByVideoId.set(video.id, video.views);
        }

        return (postsData.data ?? []).map((post: any) => ({
            platformPostId: post.id,
            publishedAt: new Date(post.created_time),
            impressions: null,
            reach: null,
            views: viewsByVideoId.get(post.id) ?? null,
            likes: post.reactions?.summary?.total_count ?? null,
            comments: post.comments?.summary?.total_count ?? null,
            shares: post.shares?.count ?? 0,
            saves: null,
            watchTimeAvg: null,
            description: post.message ?? null,
            permalinkUrl: post.permalink_url ?? null,
        }));
    }
}
