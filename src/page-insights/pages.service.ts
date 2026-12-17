import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Page } from './page.schema';
import { DailySnapshot } from './daily-snapshot.schema';
import { PostMetric } from './post-metric.schema';

@Injectable()
export class PagesService {
    constructor(
        @InjectModel('Page') private readonly model: Model<Page>,
        @InjectModel('DailySnapshot') private readonly snapshotModel: Model<DailySnapshot>,
        @InjectModel('PostMetric') private readonly postMetricModel: Model<PostMetric>,
    ) { }

    async create(body: any) {
        return this.model.create(body);
    }

    async update(id: string, body: any) {
        return this.model.findByIdAndUpdate(id, body, { new: true });
    }

    async remove(id: string) {
        return this.model.findByIdAndDelete(id);
    }

    async findAll() {
        return this.model.find();
    }

    async findOne(id: string) {
        return this.model.findById(id);
    }

    async findActive() {
        return this.model.find({ active: true });
    }

    async findByIds(ids: string[]) {
        return this.model.find({ _id: { $in: ids } });
    }

    async findByMediaOutletId(mediaOutletId: string) {
        const filter: any = { mediaOutletId };
        return this.model.find(filter);
    }

    async recordSnapshot(pageId: string, body: any) {
        const filter: any = { pageId, date: new Date(body.date) };
        const update: any = { ...body, pageId, date: new Date(body.date) };
        return this.snapshotModel.findOneAndUpdate(
            filter,
            update,
            { upsert: true, new: true },
        );
    }

    async getSnapshotHistory(pageId: string, from?: string, to?: string) {
        const filter: any = { pageId };
        if (from || to) {
            filter.date = {};
            if (from) filter.date.$gte = new Date(from);
            if (to) filter.date.$lte = new Date(to);
        }
        return this.snapshotModel.find(filter).sort({ date: 1 });
    }

    async getSnapshotByDate(pageId: string, date: Date) {
        const filter: any = { pageId, date };
        return this.snapshotModel.findOne(filter);
    }

    async getSnapshotsInRange(pageId: string, from: Date, to: Date) {
        const filter: any = { pageId, date: { $gte: from, $lte: to } };
        return this.snapshotModel.find(filter).sort({ date: 1 });
    }

    async recordPost(pageId: string, body: any) {
        const capturedAt = body.capturedAt ? new Date(body.capturedAt) : new Date();
        const dayStart = new Date(capturedAt);
        dayStart.setUTCHours(0, 0, 0, 0);
        const dayEnd = new Date(capturedAt);
        dayEnd.setUTCHours(23, 59, 59, 999);

        const filter: any = {
            pageId,
            platformPostId: body.platformPostId,
            capturedAt: { $gte: dayStart, $lte: dayEnd },
        };
        const update: any = { ...body, pageId, capturedAt };
        return this.postMetricModel.findOneAndUpdate(filter, update, { upsert: true, new: true });
    }

    async getRecentPosts(pageId: string, limit: number, options?: { sort?: 'views'; from?: Date; to?: Date }) {
        const filter: any = { pageId };
        if (options?.from || options?.to) {
            filter.capturedAt = {};
            if (options.from) filter.capturedAt.$gte = options.from;
            if (options.to) filter.capturedAt.$lte = options.to;
        }
        const sortSpec: any = options?.sort === 'views' ? { views: -1 } : { capturedAt: -1 };

        if (options?.sort === 'views') {
            const candidates = await this.postMetricModel.find(filter).sort(sortSpec).limit(limit * 5);
            const seen = new Set<string>();
            const deduped: any[] = [];
            for (const post of candidates) {
                if (seen.has(post.platformPostId)) continue;
                seen.add(post.platformPostId);
                deduped.push(post);
                if (deduped.length >= limit) break;
            }
            return deduped;
        }

        return this.postMetricModel.find(filter).sort(sortSpec).limit(limit);
    }

    async getTopPosts(from: Date, to: Date, limit: number) {
        const filter: any = { capturedAt: { $gte: from, $lte: to } };
        const candidates = await this.postMetricModel.find(filter).sort({ views: -1 }).limit(limit * 5);
        const seen = new Set<string>();
        const deduped: any[] = [];
        for (const post of candidates) {
            const key = `${post.pageId.toString()}:${post.platformPostId}`;
            if (seen.has(key)) continue;
            seen.add(key);
            deduped.push(post);
            if (deduped.length >= limit) break;
        }
        return deduped;
    }

    async getTopPostsByEngagement(from: Date, to: Date, limit: number) {
        const candidates = await this.postMetricModel.aggregate([
            { $match: { capturedAt: { $gte: from, $lte: to } } },
            { $addFields: { engagementAbs: { $add: [{ $ifNull: ['$likes', 0] }, { $ifNull: ['$comments', 0] }, { $ifNull: ['$shares', 0] }] } } },
            { $sort: { engagementAbs: -1 } },
            { $limit: limit * 5 },
        ]);
        const seen = new Set<string>();
        const deduped: any[] = [];
        for (const post of candidates) {
            const key = `${post.pageId.toString()}:${post.platformPostId}`;
            if (seen.has(key)) continue;
            seen.add(key);
            deduped.push(post);
            if (deduped.length >= limit) break;
        }
        return deduped;
    }

    async getPostsCapturedOn(pageId: string, date: Date) {
        const start = new Date(date);
        start.setUTCHours(0, 0, 0, 0);
        const end = new Date(date);
        end.setUTCHours(23, 59, 59, 999);
        const filter: any = { pageId, capturedAt: { $gte: start, $lte: end } };
        return this.postMetricModel.find(filter);
    }

    async getPostsCapturedBefore(pageId: string, date: Date) {
        const filter: any = { pageId, capturedAt: { $lt: date } };
        return this.postMetricModel.find(filter);
    }
}
