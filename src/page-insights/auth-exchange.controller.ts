import { Controller, Post, Body } from '@nestjs/common';
import { AuthExchangeService } from './auth-exchange.service';

@Controller('trendsapi/page-insights/auth')
export class AuthExchangeController {
    constructor(private _service: AuthExchangeService) { }

    @Post('exchange-facebook-token')
    async exchangeFacebookToken(@Body() body: any) {
        return this._service.exchangeFacebookToken(body.userAccessToken);
    }
}
