import { Body, Controller, Get, HttpCode, HttpStatus, InternalServerErrorException, NotFoundException, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AppService } from './app.service';
import { AuthService } from 'src/auth/auth.service';
import { Public } from 'src/common/decorators/public.decorator';
import { AuthGuard } from '@nestjs/passport';
import { GetCurrentUserId } from 'src/common/decorators/get-current-user.decorator';
import { MailerService } from '@nestjs-modules/mailer';
import { NotificationsService } from 'src/notifications/notifications.service';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { ScrapersService } from 'src/scrapers/scrapers.service';
import { CronService } from 'src/cron/cron.service';
@Controller('trendsapi')
export class AppController {
    constructor(private readonly appService: AppService, private cronService: CronService, private readonly authService: AuthService, private readonly mailerService: MailerService, private readonly notificationService: NotificationsService, private configService: ConfigService, private scrapperService: ScrapersService) { }
    @Get('verifyId/:id')
    async verifyId(@Param('id') id: string) {
        const exists = await this.appService.verifyId(id);
        if (!exists) {
            throw new NotFoundException('ID not found in any collection');
        }
        return;
    }
    @Public()
    @Post('signIn')
    login(@Body() dto: any) {
        return this.authService.login(dto);
    }
    @Public()
    @UseGuards(AuthGuard('jwt-refresh'))
    @Post('refresh')
    @HttpCode(HttpStatus.OK)
    refreshTokens(
        @GetCurrentUserId() userId: string,
        @Req() req: any
    ) {
        const user = req.user;
        return this.authService.refreshTokens(userId, user.refreshToken);
    }
    @Public()
    @Post('webhook-evolution')
    async handleEvolutionWebhook(@Body() data: any) {
        let scrapers: any = [];
        if (data.event === 'messages.upsert') {
            let flag = "step0"
            const message = data.data.message?.conversation || data.data.message?.extendedTextMessage?.text;
            const remoteJid = data.data.key.remoteJid;
            if (message == "Generar reporte" && remoteJid == "59164249284@s.whatsapp.net") {
                this.cronService.manualUpdate();
            }
            /* if (message.includes("Reporte") && remoteJid == "59164249284@s.whatsapp.net") {
                const regex = /Reporte\s+(\d+)/i;
                const match = message.match(regex);
                if (match) {
                    const extractedNumber = parseInt(match[1], 10);
                    console.log(extractedNumber)
                    console.log(scrapers[0])

                }

            } */
        }
        const connectionStatus = data.data?.state || data.state;
        if (connectionStatus === 'close' || connectionStatus === 'refused') {
            await this.sendEmailAlert(data.instance);
        }
    }
    private async sendEmailAlert(instanceName: string) {
        console.log('Enviando correo de alerta para la instancia:', instanceName);
        try {
            await this.mailerService.sendMail({
                to: this.configService.get<string>('ALERT_EMAIL'),
                subject: `🚨 ALERTA: WhatsApp Desconectado (${instanceName})`,
                html: `
          <h3>Atención, Polimatía</h3>
          <p>La instancia de WhatsApp <b>${instanceName}</b> se ha desconectado.</p>
          <p>Estado detectado: <b>CLOSE</b></p>
          <p>Por favor, revisa el servidor o vuelve a escanear el código QR si es necesario.</p>
          <br>
          <hr>
          <small>Enviado automáticamente por Trends API Gateway</small>
        `,
            });
            console.log('Correo de alerta enviado correctamente');
        } catch (error) {
            console.error('Error enviando el correo:', error);
        }
    }
    @Public()
    @Get('test-error')
    triggerError() {
        throw new InternalServerErrorException('Prueba de error para WhatsApp');
    }
    @Public()
    @Post('urlNotification')
    urlNotification(@Body() body: any) {
        this.notificationService.urlNotification(body);
    }
}
