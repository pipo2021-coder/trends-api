import { Injectable } from '@nestjs/common';
import { Types, Connection } from 'mongoose';
import { InternalServerErrorException } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';

@Injectable()
export class AppService {
    constructor(@InjectConnection() private readonly connection: Connection) { }
    async verifyId(id: string) {
        if (!Types.ObjectId.isValid(id)) {
            return false;
        }
        const db = this.connection.db;
        if (!db) {
            throw new InternalServerErrorException('Database connection not ready');
        }
        try {
            const collections = await db.listCollections().toArray();
            const objectId = new Types.ObjectId(id);
            const searchPromises = collections.map((col) =>
                db.collection(col.name).findOne({ _id: objectId }, { projection: { _id: 1 } })
            );
            const results = await Promise.all(searchPromises);
            return results.some((doc) => doc !== null);
        } catch (error) {
            throw new InternalServerErrorException('Error searching in database');
        }
    }
}
