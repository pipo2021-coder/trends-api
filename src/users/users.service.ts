import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { User } from './users.schema';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
@Injectable()
export class UsersService {
    constructor(
        @InjectModel('User') private readonly model: Model<User>,
    ) { }
    async create(createUserDto: any) {
        const { password, ...userData } = createUserDto;
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);
        const newUser = {
            ...userData,
            password: hashedPassword,
        };
        const user = await this.model.create(newUser);
        return user;
    }
    async getUsers() {
        return this.model.find({}, { password: 0 });
    }
    async deleteUser(id: string) {
        return this.model.findByIdAndDelete(id);
    }
}
