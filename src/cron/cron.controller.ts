import { Controller, Get, Param, NotFoundException } from '@nestjs/common';
import { CronService } from './cron.service';
import { ScrapersService } from 'src/scrapers/scrapers.service';
import { Public } from 'src/common/decorators/public.decorator';

@Controller('trendsapi/cron')
export class CronController {
    constructor(
        private cronService: CronService,
        private scrapersService: ScrapersService,
    ) { }

    // Dispara a mano el mismo flujo que corre el cron programado (dataset -> embeddings ->
    // tendencias -> sentimientos -> reporte -> envío por WhatsApp) para UN scraper, buscado
    // por nombre en vez de por id. Pensado para probar de punta a punta sin esperar al horario
    // del cron ni tener que buscar el ObjectId a mano.
    @Public()
    @Get('runByName/:name')
    async runByName(@Param('name') name: string) {
        const scraper = await this.scrapersService.getScraperByName(name);
        if (!scraper) {
            throw new NotFoundException(`No existe ningún scraper con el nombre "${name}"`);
        }
        return this.cronService.processScraperWithRetry(scraper._id.toString());
    }
}
