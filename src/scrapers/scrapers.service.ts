import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
@Injectable()
export class ScrapersService {
    constructor(
        @InjectModel("Scraper") private model: Model<any>,
        @InjectModel("Dataset") private datasetModel: Model<any>,
        @InjectModel("Trends") private trendsModel: Model<any>,
    ) { }

    async create(sraper) {
        const newScraper = new this.model(sraper);
        return await newScraper.save();
    }
    async getScraper(scraper_id) {
        const scraper = this.model.findById(scraper_id);
        return scraper;
    }
    async getScraperByName(name: string) {
        return await this.model.findOne({ name });
    }
    async getScrapersDashboard() {
        const scrapers = await this.model.find({ "state": { "$ne": "disabled" } });
        const datasets: any[] = []
        const trends: any[] = []
        for await (const scraper of scrapers) {
            const dataset = await this.datasetModel.find({ scraper: scraper._id });
            datasets.push(dataset.length)
            const trend = await this.trendsModel.find({ scraper: scraper._id, active: true });
            trends.push(trend);
        }
        return { scrapers, datasets, trends };
    }
    async updateScraperState(id, state) {
        const d = new Date();
        const fechaTexto = d.toLocaleString("en-US", { timeZone: "America/La_Paz" });
        const hoyEnZona = new Date(fechaTexto);
        const epoch = Math.floor(hoyEnZona.getTime() / 1000);
        const updateScraper = await this.model.findByIdAndUpdate(id, { state: state, lastUpdate: epoch });
        return updateScraper;
    }
    async updateScraper(id, scraper) {
        return await this.model.findByIdAndUpdate(id, scraper)
    }
    async activateCron(id) {
        const activateCron = await this.model.findByIdAndUpdate(id, { cronjob: true });
        return activateCron;
    }
    async disableCron(id) {
        const disableCron = await this.model.findByIdAndUpdate(id, { cronjob: false });
        return disableCron;
    }
    async getScrapers() {
        return await this.model.find().lean().exec();
    }
    async getTopAuthors(limit = 20) {
        const scrapers = await this.model.find({ state: { $ne: 'disabled' } }, { _id: 1 });
        const scraperIds = scrapers.map(s => s._id);

        return await this.datasetModel.aggregate([
            { $match: { scraper: { $in: scraperIds } } },
            {
                $group: {
                    _id: '$authorMeta.id',
                    nickName: { $first: '$authorMeta.nickName' },
                    name: { $first: '$authorMeta.name' },
                    avatar: { $first: '$authorMeta.avatar' },
                    profileUrl: { $first: '$authorMeta.profileUrl' },
                    verified: { $first: '$authorMeta.verified' },
                    fans: { $first: '$authorMeta.fans' },
                    posts: { $sum: 1 },
                    totalPlayCount: { $sum: '$playCount' },
                    totalDiggCount: { $sum: '$diggCount' },
                    totalShareCount: { $sum: '$shareCount' },
                    totalCommentCount: { $sum: '$commentCount' },
                    scrapers: { $addToSet: '$scraper' },
                },
            },
            { $match: { _id: { $ne: null } } },
            { $sort: { posts: -1 } },
            { $limit: limit },
        ]);
    }
}

