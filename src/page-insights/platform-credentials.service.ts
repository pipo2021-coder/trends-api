import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { PlatformCredential } from './platform-credential.schema';
import { encrypt, decrypt } from './crypto.util';

@Injectable()
export class PlatformCredentialsService {
    constructor(
        @InjectModel('PlatformCredential') private readonly model: Model<PlatformCredential>,
    ) { }

    async saveCredential(pageId: string, platform: string, accessToken: string, expiresAt: Date) {
        const filter: any = { pageId, platform };
        const update: any = {
            pageId,
            platform,
            accessTokenEncrypted: encrypt(accessToken),
            expiresAt,
        };
        return this.model.findOneAndUpdate(filter, update, { upsert: true, new: true });
    }

    async getDecryptedToken(pageId: string, platform: string): Promise<string | null> {
        const filter: any = { pageId, platform };
        const credential = await this.model.findOne(filter);
        if (!credential) return null;
        return decrypt(credential.accessTokenEncrypted);
    }
}
