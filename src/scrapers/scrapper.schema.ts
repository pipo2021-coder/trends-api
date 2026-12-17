import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
export type ScraperDocument = Scraper & Document;

@Schema({ timestamps: true })
export class Scraper {
    @Prop()
    name: string;
    @Prop()
    commentsPerPost: number;
    @Prop({ default: false })
    excludePinnedPosts: boolean;
    @Prop()
    hashtags: string[];
    @Prop()
    maxRepliesPerComment: number;
    @Prop({ default: "BO" })
    proxyCountryCode: string;
    @Prop()
    resultsPerPage: number;
    @Prop({ default: 0 })
    minLikes: number;
    @Prop({ default: 3 })
    maxVideosPerAuthor: number;
    @Prop({ default: false })
    scrapeRelatedVideos: boolean;
    @Prop({ default: "1" })
    searchDatePosted: string;
    @Prop({ default: 20 })
    maxProfilesPerQuery: number;
    @Prop()
    searchQueries: string[];
    @Prop({ default: "/video" })
    searchSection: string;
    @Prop({ default: "1" })
    searchSorting: string;
    @Prop({ default: "MOST_LIKED" })
    videoSearchSorting: string;
    @Prop({ default: "PAST_24_HOURS" })
    videoSearchDateFilter: string;
    @Prop({ default: "1 day" })
    oldestPostDateUnified: string;
    @Prop({ default: false })
    shouldDownloadAvatars: boolean;
    @Prop({ default: false })
    shouldDownloadCovers: boolean;
    @Prop({ default: false })
    shouldDownloadMusicCovers: boolean;
    @Prop({ default: false })
    shouldDownloadSlideshowImages: boolean;
    @Prop({ default: false })
    shouldDownloadSubtitles: boolean;
    @Prop({ default: false })
    shouldDownloadVideos: boolean;
    @Prop({ default: "created" })
    state: string;
    @Prop({ default: 0 })
    lastUpdate: number;
    @Prop({ default: false })
    cronjob: boolean;
    @Prop()
    lastRunId: string;
    @Prop()
    lastRunPayloadHash: string;
    @Prop()
    lastRunAt: Date;
}

export const scraperSchema = SchemaFactory.createForClass(Scraper);