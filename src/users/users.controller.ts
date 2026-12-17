import { Controller, Post, Get, Param, Body } from '@nestjs/common';
import { Public } from 'src/common/decorators/public.decorator';
import { UsersService } from './users.service';

@Controller('trendsapi/users')
export class UsersController {
    constructor(private readonly usersService: UsersService) { }
    @Public()
    @Post('register')
    async register(@Body() registerDto) {
        return this.usersService.create(registerDto);
    }
    @Get('getUsers')
    async getUsers() {
        return this.usersService.getUsers();
    }
    @Get('deleteUser/:id')
    async deleteUser(@Param('id') id: string) {
        return this.usersService.deleteUser(id);
    }
}
