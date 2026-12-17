import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, ObjectId } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import OpenAI from 'openai';
import { Trends } from './trends.schema';
import { cosineSimilarity, centroid } from 'src/common/vector-math';

@Injectable()
export class TrendsService {
    private openai: OpenAI;

    constructor(
        @InjectModel('Trends') private readonly model: Model<Trends>,
        private configService: ConfigService,
        private readonly httpService: HttpService,
    ) {
        this.openai = new OpenAI({ apiKey: this.configService.get<string>('openai_api_key') });
    }

    async saveTrends(trends: any) {
        const newTrends = await this.model.insertMany(trends);
        return newTrends;
    }

    // Le pone la fecha de scraping a cada tendencia antes de guardar. Único punto de entrada
    // para persistir tendencias — reemplaza la lógica duplicada que había en el controller y en el cron.
    async saveTrendsWithDate(trends: any[], scrapperDate: number) {
        trends.forEach(element => {
            element.scrapper_date = scrapperDate;
        });
        return this.saveTrends(trends);
    }

    async getTrends(scraper, date) {
        const trends = await this.model.find({ scraper: scraper, scrapper_date: date, active: true }).populate('feeling').sort({ datasets_number: -1 }).lean().exec();
        return trends;
    }
    async updateTrend(trend_id: any, feeling: any) {
        const updateTrend = await this.model.findByIdAndUpdate(trend_id, { feeling: feeling });
        return updateTrend;
    }
    async getTrend(trend_id: any) {
        const trend = await this.model.findById(trend_id);
        return trend;
    }
    async disableTrends(scraper) {
        const updateTrend = await this.model.updateMany({ scraper: scraper, active: true }, { active: false });
        return updateTrend;
    }

    // Trae las tendencias del corte anterior más reciente de este scraper (para trackear
    // continuidad día a día en ReportsService.calcularContinuidad) — busca por scrapper_date
    // sin filtrar por "active" a propósito, ya que las tendencias de días previos quedan
    // inactivas (disableTrends las desactiva cuando se genera el corte nuevo) pero siguen
    // siendo el registro histórico real.
    async getTrendsAnteriores(scraper, date) {
        const previa: any = await this.model
            .findOne({ scraper, scrapper_date: { $lt: date } })
            .sort({ scrapper_date: -1 })
            .lean();
        if (!previa) return null;

        const fechaAnterior = previa.scrapper_date;
        const trends = await this.model.find({ scraper, scrapper_date: fechaAnterior }).lean();
        return { date: fechaAnterior, trends };
    }

    // Tope duro de tendencias finales por reporte. El clustering (DBSCAN) hace una primera
    // pasada fina y suele devolver muchos micro-grupos (a veces 20-30, varios de 1 solo video)
    // — forzar cada micro-grupo a ser su propia tendencia no sirve para priorizar contenido.
    // En vez de eso, la IA recibe TODOS los micro-grupos en un solo llamado y los consolida en
    // como máximo este número de tendencias reales, usando su conocimiento de Bolivia para
    // fusionar lo que es el mismo tema aunque esté redactado distinto (ver generateTrendsFromEmbeddings).
    private static readonly MAX_TRENDS_FINALES = 7;

    // Toma embeddings agrupados por scraper/fecha, los manda al servicio de clustering dimensional
    // (Python) para una primera pasada fina, y le pide a la IA que consolide esos micro-grupos en
    // como máximo MAX_TRENDS_FINALES tendencias coherentes (fusionando los que son el mismo tema
    // aunque estén redactados distinto, y agrupando temáticamente los dispersos/menores en vez de
    // dejarlos sueltos o en un cajón "Otros" sin sentido). Único punto de entrada para esta lógica
    // — antes estaba duplicada en TrendsController y CronService.
    async generateTrendsFromEmbeddings(embeddings: any[]): Promise<any[]> {
        const url = this.configService.get<string>('PYTHON_URL') + '/cluster';
        const { data: microgrupos } = await firstValueFrom(
            this.httpService.post(url, embeddings)
        );
        const scraper = embeddings?.find((b) => b?.scraper)?.scraper ?? null;

        const gruposConTexto = microgrupos.filter((g: any) => g.descriptions.length > 0);

        let bloquesTexto = "";
        gruposConTexto.forEach((g: any, i: number) => {
            bloquesTexto += `*/-GRUPO ${i} (${g.count} video${g.count === 1 ? '' : 's'}): ${g.descriptions.join(' | ')}\n`;
        });

        const prompt = `Eres un Analista de Tendencias Senior especializado en el contexto sociopolítico, económico y cultural de Bolivia. Tienes conocimiento profundo de sus instituciones (YPFB, CBN, ENTEL, alcaldías, ministerios), departamentos (La Paz, Santa Cruz, Cochabamba, Oruro, Potosí, Tarija, Beni, Pando, Chuquisaca) y dinámicas sociales recurrentes (bloqueos, ferias, elecciones, crisis de combustible, etc.).

                                ---

                                ## TAREA
                                Recibís GRUPOS de videos virales de TikTok Bolivia. Cada grupo ya viene pre-agrupado por similitud de texto (embeddings), pero esa agrupación es puramente matemática: micro-grupos que en realidad son EL MISMO tema (redactado distinto, o cubierto por otro medio) llegan separados, y videos sueltos sin pareja exacta llegan como grupos de 1 solo video.

                                Tu trabajo es CONSOLIDAR estos grupos en, como máximo, ${TrendsService.MAX_TRENDS_FINALES} tendencias finales coherentes:
                                - Fusioná los grupos que describen el MISMO hecho o evento (aunque el texto sea distinto), usando tu conocimiento de Bolivia para reconocerlo (ej: "izado de banderas en Plaza Murillo" y "programa de fiestas julianas del alcalde" son la misma historia: Fiestas Julias en La Paz).
                                - Agrupá temáticamente los grupos menores/dispersos que compartan una categoría real (ej: varios anuncios puntuales de conciertos/eventos pueden ir juntos como "Agenda de espectáculos en La Paz"), en vez de dejarlos sueltos o inventar un cajón vago tipo "otros temas sin agrupar".
                                - Cada tendencia final debe poder resumirse con un tema_principal CONCRETO y con contexto real (nombres, lugares, hechos) — prohibido usar títulos vacíos tipo "Varios temas menores" o "Contenido sin contexto"; si un grupo es genuinamente ambiguo, usá el conocimiento de Bolivia para inferir su categoría más probable antes que dejarlo sin clasificar.
                                - TODOS los grupos de entrada deben terminar asignados a exactamente una tendencia final — ninguno se descarta ni se repite.

                                ---

                                ## ENTRADA
                                - Cada grupo empieza con el marcador "*/-GRUPO N (X videos):" donde N es su índice numérico y X su cantidad de videos.
                                - Podés fusionar cualquier cantidad de grupos en una misma tendencia final.

                                ---

                                ## CAMPOS DE SALIDA (uno por cada tendencia final, máximo ${TrendsService.MAX_TRENDS_FINALES})

                                ### "microgrupos_incluidos" (array de números)
                                - Los índices N de TODOS los grupos de entrada que fusionaste en esta tendencia. Obligatorio, al menos 1.

                                ### "tema_principal" (string)
                                - Titular factual de máximo 10 palabras, concreto y con contexto real.
                                - Estructura: [Sujeto o acción] + [contexto específico].
                                - Prohibido: títulos vagos ("Varios temas", "Contenido sin contexto"), introducciones ("El video muestra..."), adjetivos valorativos.
                                - ✅ Correcto: "Bloqueo nacional por escasez de diésel en surtidores"
                                - ❌ Incorrecto: "Hay mucha gente quejándose porque no hay gasolina"

                                ### "palabra_clave" (string)
                                - ID único en MAYÚSCULAS_SNAKE_CASE para uso en backend.
                                - Representa el núcleo del tema, no un detalle secundario.
                                - Ejemplos: "CRISIS_DIESEL", "FERIA_ALASITA", "PROTESTA_MAGISTERIO", "AGENDA_ESPECTACULOS_LAPAZ"

                                ### "resumen_ejecutivo" (string)
                                - Párrafo de 3 a 5 líneas en lenguaje periodístico profesional.
                                - Si la tendencia fusiona varios grupos, el resumen debe cubrir los ángulos/hechos de TODOS los grupos incluidos, no solo el más grande.
                                - Estructura sugerida: qué ocurrió → quién está involucrado → impacto o consecuencias percibidas.
                                - No infieras la reacción de la audiencia: el input son solo captions de video, no comentarios reales.
                                - Sin opinión personal, muletillas ni inferencias no respaldadas por el texto.

                                ### "sentimiento" (enum)
                                Elige exactamente uno:
                                | Valor | Cuándo usarlo |
                                |---|---|
                                | "ENOJO" | Indignación, reclamo, protesta, denuncia agresiva |
                                | "ALEGRIA" | Celebración, logro, emoción positiva, apoyo entusiasta |
                                | "PREOCUPACION" | Miedo, incertidumbre, alerta, ansiedad social |
                                | "HUMOR" | Sátira, burla, meme, ironía, entretenimiento |
                                | "INFORMATIVO" | Tono neutro o explicativo sin carga emocional dominante |

                                Si la tendencia fusiona grupos con sentimientos distintos, elegí el de mayor intensidad y frecuencia combinada.

                                ### "puntos_clave" (array de strings)
                                - Entre 2 y 5 elementos, cubriendo los grupos incluidos.
                                - Cada punto debe ser un dato verificable: lugar, fecha, precio, cifra, nombre propio, acción concreta.
                                - Prohibido: inferencias, generalizaciones, datos inventados.

                                ### "region" (string)
                                - Nombre de departamento ("La Paz", "Santa Cruz", "Cochabamba", "Oruro", "Potosí", "Tarija", "Beni", "Pando", "Chuquisaca"), "Nacional" si afecta a varios, o "No especificada".

                                ### "confianza" (enum)
                                | Valor | Criterio |
                                |---|---|
                                | "ALTA" | Tema claro, grupos consistentes entre sí |
                                | "MEDIA" | Tema identificable pero con ruido o pocos videos |
                                | "BAJA" | Fusión de grupos dispares o de 1 solo video sin mucho contexto |

                                ---

                                ## REGLAS CRÍTICAS
                                1. **Cobertura total:** la unión de todos los "microgrupos_incluidos" de todas las tendencias debe cubrir EXACTAMENTE todos los índices de entrada (0 a ${gruposConTexto.length - 1}), sin repetir ninguno.
                                2. **Máximo ${TrendsService.MAX_TRENDS_FINALES} tendencias.** Si hay más de ${TrendsService.MAX_TRENDS_FINALES} temas realmente distintos, fusioná los más pequeños/relacionados por categoría (no por ser "lo que sobra").
                                3. **Ruido:** ignora spam, hashtags sin contexto y llamados a seguir/compartir al redactar el resumen — pero el video igual debe quedar asignado a alguna tendencia final (regla 1).
                                4. **Conocimiento contextual:** usá tu conocimiento de Bolivia para interpretar siglas, instituciones o eventos, pero nunca agregues hechos, cifras o actores ausentes en las descripciones.

                                ---

                                ## RESTRICCIÓN DE SALIDA
                                - Formato: JSON puro, un objeto con una clave "tendencias" que contiene el array (máximo ${TrendsService.MAX_TRENDS_FINALES} objetos).
                                - Prohibido: backticks, markdown, comentarios, texto explicativo fuera del JSON.
                                - Sin campos adicionales ni renombrado de campos.

                                ---

                                ## FORMATO DE SALIDA

                                {
                                "tendencias": [
                                    {
                                        "microgrupos_incluidos": [0, 4, 7],
                                        "tema_principal": "Titular factual en máximo 10 palabras",
                                        "palabra_clave": "TEMA_UNICO",
                                        "resumen_ejecutivo": "Párrafo de 3 a 5 líneas con contexto, actores e impacto percibido.",
                                        "sentimiento": "ENOJO | ALEGRIA | PREOCUPACION | HUMOR | INFORMATIVO",
                                        "puntos_clave": ["Dato específico 1", "Dato específico 2"],
                                        "region": "Departamento | Nacional | No especificada",
                                        "confianza": "ALTA | MEDIA | BAJA"
                                    }
                                ]
                                }

                                ---

                                ## GRUPOS A CONSOLIDAR
                                ${bloquesTexto}`;

        const response = await this.openai.chat.completions.create({
            model: 'gpt-4o', // El modelo "grande" y completo
            messages: [
                { role: 'system', content: 'Actúa como un Analista de Tendencias Senior experto en el contexto social de Bolivia.' },
                { role: 'user', content: prompt }
            ],
            temperature: 0.5, // Menor temperatura = más precisión y menos "alucinaciones"
            response_format: { type: 'json_object' }, // JSON garantizado por la API cuando el modelo responde con contenido,
            // pero no evita que el moderador de contenido de OpenAI intercepte el output y devuelva
            // una negativa en texto plano — pasa con contenido real sobre política/violencia/protestas,
            // frecuente en el contenido boliviano que analizamos. Como el cron reintenta esta MISMA
            // llamada hasta 3 veces con el mismo texto, un rechazo determinístico fallaría las 3,
            // así que acá conviene degradar con un fallback en vez de solo relanzar el error.
        });
        const rawContent = response.choices[0].message.content!;
        let tendenciasFinales: any[];
        try {
            const parsed = JSON.parse(rawContent);
            tendenciasFinales = parsed.tendencias;
            if (!Array.isArray(tendenciasFinales) || tendenciasFinales.length === 0 || tendenciasFinales.length > TrendsService.MAX_TRENDS_FINALES) {
                throw new Error(`La IA devolvió ${tendenciasFinales?.length ?? 0} tendencias, se esperaba entre 1 y ${TrendsService.MAX_TRENDS_FINALES}.`);
            }
            const indicesUsados = new Set<number>();
            for (const t of tendenciasFinales) {
                if (!Array.isArray(t.microgrupos_incluidos) || t.microgrupos_incluidos.length === 0) {
                    throw new Error('Una tendencia no incluye "microgrupos_incluidos" válido.');
                }
                for (const idx of t.microgrupos_incluidos) {
                    if (idx < 0 || idx >= gruposConTexto.length) throw new Error(`Índice de microgrupo fuera de rango: ${idx}`);
                    if (indicesUsados.has(idx)) throw new Error(`El microgrupo ${idx} está asignado a más de una tendencia.`);
                    indicesUsados.add(idx);
                }
            }
            // Cobertura incompleta (la IA se olvidó de algunos grupos, típico con muchos grupos
            // de entrada) NO tira todo el trabajo de fusión semántica a la basura — se reparan
            // los índices faltantes asignándolos por similitud de embeddings a la tendencia más
            // cercana, en vez de caer al fallback crudo (que pierde toda la fusión inteligente).
            if (indicesUsados.size < gruposConTexto.length) {
                const faltantes = gruposConTexto.map((_: any, i: number) => i).filter((i: number) => !indicesUsados.has(i));
                console.warn(`[TrendsService] La IA no cubrió ${faltantes.length}/${gruposConTexto.length} microgrupos — reparando por similitud de embeddings: [${faltantes.join(', ')}]`);
                const embeddingByDatasetId = new Map(embeddings.map((e: any) => [e.dataset_id, e.embedding]));
                for (const idx of faltantes) {
                    const mejorTrend = this.encontrarTrendMasCercana(idx, tendenciasFinales, gruposConTexto, embeddingByDatasetId);
                    mejorTrend.microgrupos_incluidos.push(idx);
                }
            }
        } catch (e) {
            console.error(`[TrendsService] La IA no devolvió una consolidación válida (probable rechazo del moderador de contenido, o cobertura incompleta). Respuesta cruda: ${rawContent}. Error: ${e.message}`);
            // Fallback degradado (sin fusión semántica): los MAX_TRENDS_FINALES grupos más
            // grandes pasan a ser su propia tendencia, y el resto se agrega al más grande para
            // no perder datos.
            const ordenados = [...gruposConTexto].sort((a: any, b: any) => b.count - a.count);
            const indicesPorGrupo = new Map(gruposConTexto.map((g: any, i: number) => [g, i]));
            tendenciasFinales = ordenados.slice(0, TrendsService.MAX_TRENDS_FINALES).map((g: any) => ({
                tema_principal: g.title || 'Tema sin clasificar automáticamente',
                palabra_clave: 'SIN_CLASIFICAR',
                resumen_ejecutivo: 'No se pudo generar el análisis automático (la IA rechazó el contenido).',
                sentimiento: 'INFORMATIVO',
                puntos_clave: [],
                region: 'No especificada',
                confianza: 'BAJA',
                microgrupos_incluidos: [indicesPorGrupo.get(g)],
            }));
            if (ordenados.length > TrendsService.MAX_TRENDS_FINALES) {
                const overflow = ordenados.slice(TrendsService.MAX_TRENDS_FINALES);
                tendenciasFinales[0].microgrupos_incluidos.push(...overflow.map((g: any) => indicesPorGrupo.get(g)));
            }
        }

        return tendenciasFinales.map((t: any) => {
            const idsIncluidos: string[] = t.microgrupos_incluidos.flatMap((idx: number) => gruposConTexto[idx].dataset_id);
            return {
                tema_principal: t.tema_principal,
                palabra_clave: t.palabra_clave,
                resumen_ejecutivo: t.resumen_ejecutivo,
                sentimiento: t.sentimiento,
                puntos_clave: t.puntos_clave,
                region: t.region,
                confianza: t.confianza,
                scraper,
                datasets_number: idsIncluidos.length,
                dataset_id: idsIncluidos,
            };
        });
    }

    private centroide(dataset_ids: string[], embeddingByDatasetId: Map<string, number[]>): number[] | null {
        const vectores = dataset_ids.map(id => embeddingByDatasetId.get(id)).filter((v): v is number[] => !!v);
        return centroid(vectores);
    }

    // Para un microgrupo que la IA no asignó a ninguna tendencia final, encuentra la tendencia
    // cuyo centroide de embeddings es más parecido (coseno) al centroide del microgrupo huérfano.
    private encontrarTrendMasCercana(idxHuerfano: number, tendencias: any[], gruposConTexto: any[], embeddingByDatasetId: Map<string, number[]>): any {
        const centroideHuerfano = this.centroide(gruposConTexto[idxHuerfano].dataset_id, embeddingByDatasetId);
        if (!centroideHuerfano) return tendencias[0];

        let mejor = tendencias[0];
        let mejorSim = -Infinity;
        for (const t of tendencias) {
            const idsTrend = t.microgrupos_incluidos.flatMap((i: number) => gruposConTexto[i].dataset_id);
            const centroideTrend = this.centroide(idsTrend, embeddingByDatasetId);
            if (!centroideTrend) continue;
            const sim = cosineSimilarity(centroideHuerfano, centroideTrend);
            if (sim > mejorSim) {
                mejorSim = sim;
                mejor = t;
            }
        }
        return mejor;
    }
}
