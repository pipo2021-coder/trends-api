import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { PagesService } from './pages.service';
import { PlatformCredentialsService } from './platform-credentials.service';

const GRAPH_API_BASE = 'https://graph.facebook.com/v25.0';

@Injectable()
export class AuthExchangeService {
    constructor(
        private readonly httpService: HttpService,
        private readonly configService: ConfigService,
        private readonly pagesService: PagesService,
        private readonly platformCredentialsService: PlatformCredentialsService,
    ) { }

    async exchangeFacebookToken(userAccessToken: string) {
        const appId = this.configService.get<string>('FB_APP_ID');
        const appSecret = this.configService.get<string>('FB_APP_SECRET');

        const { data: longLived } = await firstValueFrom(
            this.httpService.get(`${GRAPH_API_BASE}/oauth/access_token`, {
                params: {
                    grant_type: 'fb_exchange_token',
                    client_id: appId,
                    client_secret: appSecret,
                    fb_exchange_token: userAccessToken,
                },
            }),
        );

        const expiresInSeconds = longLived.expires_in ?? 60 * 24 * 60 * 60;
        const expiresAt = new Date(Date.now() + expiresInSeconds * 1000);

        const { data: accounts } = await firstValueFrom(
            this.httpService.get(`${GRAPH_API_BASE}/me/accounts`, {
                params: { limit: 100, access_token: longLived.access_token },
            }),
        );

        const allPages = await this.pagesService.findAll();
        const matched: string[] = [];
        const unmatched: string[] = [];

        for (const account of accounts.data ?? []) {
            const page: any = allPages.find((p: any) => p.platform === 'facebook' && p.externalId === account.id);
            if (!page) {
                unmatched.push(account.id);
                continue;
            }
            await this.platformCredentialsService.saveCredential(
                page._id.toString(),
                'facebook',
                account.access_token,
                expiresAt,
            );
            matched.push(account.id);
        }

        return { matched: matched.length, unmatched };
    }
}
