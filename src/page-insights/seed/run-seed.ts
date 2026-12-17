import mongoose from 'mongoose';
import * as fs from 'fs';
import * as path from 'path';
import { mediaOutletSchema, MediaOutletDocument } from '../media-outlet.schema';
import { pageSchema, PageDocument } from '../page.schema';
import { dailySnapshotSchema, DailySnapshotDocument } from '../daily-snapshot.schema';
import { parseCsv } from './csv.util';

function numOrNull(s: string | undefined): number | null {
    if (s === undefined || s === '') return null;
    const n = Number(s);
    return isNaN(n) ? null : n;
}

async function main() {
    const mongoUrl = process.env.MONGO_URL;
    if (!mongoUrl) {
        console.error('Falta MONGO_URL en el entorno. Uso: MONGO_URL=... npx ts-node src/page-insights/seed/run-seed.ts --date=YYYY-MM-DD');
        process.exit(1);
    }
    const dateArg = process.argv.find((a) => a.startsWith('--date='));
    if (!dateArg) {
        console.error('Falta --date=YYYY-MM-DD (fecha a la que corresponde el baseline snapshot).');
        process.exit(1);
    }
    const dateStr = dateArg.split('=')[1];
    const snapshotDate = new Date(dateStr);

    await mongoose.connect(mongoUrl);
    const MediaOutletModel = mongoose.model<MediaOutletDocument>('MediaOutlet', mediaOutletSchema);
    const PageModel = mongoose.model<PageDocument>('Page', pageSchema);
    const DailySnapshotModel = mongoose.model<DailySnapshotDocument>('DailySnapshot', dailySnapshotSchema);

    const seedDir = __dirname;
    const outletsCsv = parseCsv(fs.readFileSync(path.join(seedDir, 'media-outlets.seed.csv'), 'utf-8'));
    const pagesCsv = parseCsv(fs.readFileSync(path.join(seedDir, 'pages.seed.csv'), 'utf-8'));
    const baselineCsv = parseCsv(fs.readFileSync(path.join(seedDir, 'baseline-snapshot.seed.csv'), 'utf-8'));

    const [, ...outletsRows] = outletsCsv;
    const outletIdToMongoId = new Map<string, string>();
    for (const row of outletsRows) {
        const [csvId, name, region, targetAudiencePrimary, targetAudienceSecondary, editorialLine, active] = row;
        const doc = await MediaOutletModel.findOneAndUpdate(
            { name },
            {
                name,
                region,
                targetAudiencePrimary: targetAudiencePrimary || null,
                targetAudienceSecondary: targetAudienceSecondary || null,
                editorialLine: editorialLine || null,
                active: active === 'True',
            } as any,
            { upsert: true, new: true },
        );
        outletIdToMongoId.set(csvId, (doc as any)._id.toString());
    }
    console.log(`MediaOutlets: ${outletIdToMongoId.size} procesados.`);

    const [, ...pagesRows] = pagesCsv;
    const pageKeyToMongoId = new Map<string, string>();
    for (const row of pagesRows) {
        const [csvMediaOutletId, platform, handleOrUrl, accountRole, externalId] = row;
        const mongoOutletId = outletIdToMongoId.get(csvMediaOutletId);
        if (!mongoOutletId) {
            console.warn(`Sin MediaOutlet para csvMediaOutletId=${csvMediaOutletId}, se salta ${handleOrUrl}`);
            continue;
        }
        const doc = await PageModel.findOneAndUpdate(
            { mediaOutletId: mongoOutletId, platform, handleOrUrl } as any,
            {
                mediaOutletId: mongoOutletId,
                platform,
                handleOrUrl,
                accountRole,
                externalId: externalId || null,
                active: true,
            } as any,
            { upsert: true, new: true },
        );
        pageKeyToMongoId.set(`${csvMediaOutletId}:${platform}:${accountRole}`, (doc as any)._id.toString());
    }
    console.log(`Pages: ${pageKeyToMongoId.size} procesadas.`);

    const [, ...baselineRows] = baselineCsv;
    let snapshotsWritten = 0;
    for (const row of baselineRows) {
        const [csvMediaOutletId, platform, followers, posts, views, interactions] = row;
        const pageMongoId = pageKeyToMongoId.get(`${csvMediaOutletId}:${platform}:principal`);
        if (!pageMongoId) {
            console.warn(`Sin página principal para mediaOutletId=${csvMediaOutletId} platform=${platform}, se salta el snapshot baseline.`);
            continue;
        }
        await DailySnapshotModel.findOneAndUpdate(
            { pageId: pageMongoId, date: snapshotDate } as any,
            {
                pageId: pageMongoId,
                date: snapshotDate,
                followers: numOrNull(followers) ?? 0,
                impressions: numOrNull(views),
                reach: null,
                profileViews: null,
                engagedUsers: numOrNull(interactions),
                totalPosts: numOrNull(posts),
                source: 'manual',
                status: 'ok',
            } as any,
            { upsert: true, new: true },
        );
        snapshotsWritten++;
    }
    console.log(`DailySnapshot baseline: ${snapshotsWritten} escritos para ${dateStr}.`);

    console.log('\n--- Verificación post-seed ---');
    const checks: Array<[string, number, number]> = [
        ['MediaOutlets (total)', await MediaOutletModel.countDocuments(), 50],
        ['Pages (total)', await PageModel.countDocuments(), 156],
        ['Pages (facebook)', await PageModel.countDocuments({ platform: 'facebook' } as any), 51],
        ['Pages (instagram)', await PageModel.countDocuments({ platform: 'instagram' } as any), 50],
        ['Pages (tiktok)', await PageModel.countDocuments({ platform: 'tiktok' } as any), 55],
        ['Pages (facebook con externalId/page_id)', await PageModel.countDocuments({ platform: 'facebook', externalId: { $ne: null } } as any), 50],
        [`DailySnapshot baseline (${dateStr})`, await DailySnapshotModel.countDocuments({ date: snapshotDate } as any), 150],
    ];
    let allOk = true;
    for (const [label, actual, expected] of checks) {
        const ok = actual === expected;
        if (!ok) allOk = false;
        console.log(`${ok ? 'OK' : 'MISMATCH'} — ${label}: ${actual} (esperado ${expected})`);
    }
    if (!allOk) {
        console.warn('\nHay conteos que no coinciden con lo esperado — revisar duplicados o filas salteadas antes de seguir.');
    } else {
        console.log('\nTodos los conteos coinciden con lo esperado.');
    }

    await mongoose.disconnect();
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
