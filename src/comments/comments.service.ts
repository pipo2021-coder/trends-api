import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import axios from 'axios';
@Injectable()
export class CommentsService {
    constructor(
        @InjectModel("Comments") private model: Model<any>,
        @InjectModel("Dataset") private modelDataset: Model<any>,
    ) { }

    async saveComments(comments): Promise<any> {
        return await this.model.bulkWrite(
            comments.map(item => ({
                updateOne: {
                    filter: { id: item.id },
                    update: {
                        $set: {
                            id: item.id,
                            video_id: item.video_id,
                            videoWebUrl: item.videoWebUrl,
                            text: item.text,
                            likes: item.likes,
                            created_at: item.created_at,
                            replies_count: item.replies_count,
                            author: item.author,
                        }
                    },
                    upsert: true
                },

            }))
        );
    }
    async getComments(dataset_id) {
        const dataset = await this.modelDataset.findById(dataset_id);
        return await this.model.find({ video_id: dataset.video_id });
    }
    async getCommentsDataset(url: string) {
        try {
            const response = await axios.get(url);
            return response.data;
        } catch (error) {
            console.error(error);
            throw error;
        }
    }
}
