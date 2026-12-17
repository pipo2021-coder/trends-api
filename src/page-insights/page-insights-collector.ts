import { Page } from './page.schema';

export interface CollectedProfile {
    followers: number;
    impressions: number | null;
    reach: number | null;
    profileViews: number | null;
    engagedUsers: number | null;
    totalPosts: number | null;
    totalLikesProfile?: number | null;
}

export interface CollectedPost {
    platformPostId: string;
    publishedAt: Date;
    impressions: number | null;
    reach: number | null;
    views: number | null;
    likes: number | null;
    comments: number | null;
    shares: number | null;
    saves: number | null;
    watchTimeAvg: number | null;
    description?: string | null;
    permalinkUrl?: string | null;
}

// Punto de extensión: cuando exista una app de Meta/TikTok aprobada, esta interfaz se implementa
// contra las APIs reales (Graph API / TikTok for Business). Hasta entonces, StubCollector no hace
// ninguna llamada de red — devuelve null/[] para dejar en claro que no hay datos que traer, sin
// romper nada que dependa de la interfaz.
export interface PageInsightsCollector {
    collectProfile(page: Page): Promise<CollectedProfile | null>;
    collectPosts(page: Page, since: Date): Promise<CollectedPost[]>;
}

export class StubCollector implements PageInsightsCollector {
    async collectProfile(_page: Page): Promise<CollectedProfile | null> {
        return null;
    }

    async collectPosts(_page: Page, _since: Date): Promise<CollectedPost[]> {
        return [];
    }
}
