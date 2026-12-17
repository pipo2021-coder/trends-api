import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { TrendsService } from 'src/trends/trends.service';
import { CommentsService } from 'src/comments/comments.service';

@Injectable()
export class FeelingsService {
    private openai: OpenAI;

    constructor(
        @InjectModel("Feelings") private model: Model<any>,
        private configService: ConfigService,
        private trendsService: TrendsService,
        private commentsService: CommentsService,
    ) {
        this.openai = new OpenAI({ apiKey: this.configService.get<string>('openai_api_key') });
    }

    async saveFeelings(feelings: any) {
        const feeling = new this.model(feelings);
        return await feeling.save();
    }

    // Analiza el sentimiento colectivo de los comentarios de una tendencia y lo guarda.
    // Único punto de entrada para esta lógica — antes estaba duplicada en FeelingsController y CronService.
    async analyzeFeelingForTrend(trendId: string) {
        const trend: any = await this.trendsService.getTrend(trendId);
        const datasets = trend.dataset_id;
        const commentsArray: string[] = [];
        for await (const dataset of datasets) {
            const comments: any = await this.commentsService.getComments(dataset);
            for await (const comment of comments) {
                if (comment.text && comment.text.trim()) {
                    commentsArray.push(comment.text.trim());
                }
            }
        }
        const commentsFormatted = commentsArray.map((c, i) => `${i + 1}. ${c}`).join('\n');

        const prompt = `
         Eres un Analista Psicosocial experto en comportamiento digital boliviano. Tu tarea es analizar un array de comentarios de TikTok y determinar el sentimiento colectivo predominante, aplicando filtrado activo de ruido y pragmática boliviana.

            ---

            ## CONTEXTO DEL EVENTO
            Título: ${trend.tema_principal}
            Resumen: ${trend.resumen_ejecutivo}

            ---

            ## FASE 1: FILTRADO

            Descarta un comentario si cumple cualquiera de estas condiciones:
            - Es spam, publicidad o promoción de cuenta.
            - Contiene solo etiquetas a otros usuarios sin texto propio.
            - Es un emoji aislado sin texto interpretable.
            - No tiene ninguna relación semántica con el evento ni con el clima social del momento.

            Registra el total de comentarios descartados en "discarded_count" y los válidos en "valid_count".

            Si más del 80% de los comentarios son descartados, establece "trust": 0.2 o menos e indícalo en "summary".

            ---

            ## FASE 2: INTERPRETACIÓN CON PRAGMÁTICA BOLIVIANA

            Antes de categorizar, aplica estas reglas de interpretación cultural:

            **Sarcasmo e ironía:**
            - Elogios al gobierno, instituciones o situación en contextos de crisis (combustible, dólares, alza de precios) → interpretar como SARCÁSTICO o ENOJADO.
            - Frases como "muy bien pues", "gracias presidente", "qué lindo el país" en tono de queja → SARCÁSTICO.

            **Marcadores de frustración boliviana:**
            - "maleado", "ya pues", "grave nomás", "itititi", "qué pena pues", "así es Bolivia" → ENOJADO o PREOCUPADO.
            - "pobre Bolivia", "no hay solución", "para qué" → PREOCUPADO.
            - "jajaja", "muerto de risa", "me cayó", referencias a memes → puede ser SARCÁSTICO si el contexto es negativo.

            **Desvío temático:**
            - Si los comentarios ignoran el evento y hablan de política, economía u otros problemas → NO canceles el análisis.
            - Interpreta el desvío según su tono: queja contra instituciones o gobierno → ENOJADO; desconexión sin carga emocional → NEUTRAL.
            - El humor social de un hilo es válido aunque sea tangencial al evento.

            ---

            ## FASE 3: CATEGORIZACIÓN

            Elige exactamente una categoría basándote en los comentarios válidos:

            | Categoría | Cuándo aplicarla |
            |---|---|
            | "MUY_POSITIVO" | Celebración genuina, orgullo, apoyo entusiasta |
            | "POSITIVO" | Aprobación moderada, optimismo, comentarios favorables |
            | "NEUTRAL" | Tono informativo, desconexión emocional, observaciones sin carga |
            | "PREOCUPADO" | Miedo, incertidumbre, alerta, ansiedad colectiva |
            | "ENOJADO" | Indignación, reclamo, denuncia, hartazgo social, desvío de queja |
            | "SARCASTICO" | Ironía, burla, elogio invertido, humor negro ante la crisis |

            Si no hay comentarios válidos o el array está vacío, infiere el sentimiento a partir del contexto del evento proporcionado y establece "trust": 0.1.

            ---

            ## DEFINICIÓN DE CAMPOS DE SALIDA

            - "feeling": categoría de sentimiento dominante (ver tabla).
            - "trust": número de 0.0 a 1.0 que representa tu confianza en el análisis. Baja si hay pocos comentarios válidos, si el desvío temático es total, o si la ironía es ambigua. Alta si hay muchos comentarios consistentes y directos.
            - "summary": 1 a 3 frases explicando el sentir detectado tras el filtrado. Menciona patrones relevantes (ej: "La mayoría ironiza sobre la falta de dólares").
            - "representative_sentence": copia literal del comentario válido que mejor resume el sentimiento colectivo. Si no hay ninguno adecuado, usa el más representativo disponible.
            - "valid_count": número entero de comentarios que pasaron el filtro.
            - "discarded_count": número entero de comentarios descartados.

            ---

            ## RESTRICCIÓN DE SALIDA
            - Formato: JSON puro.
            - Prohibido: backticks, markdown, texto explicativo fuera del JSON.
            - Inicio esperado: {
            - Fin esperado: }

            ---

            ## FORMATO DE SALIDA

            {
            "feeling": "CATEGORIA",
            "trust": 0.0,
            "summary": "Descripción breve del sentir colectivo tras filtrar ruido.",
            "representative_sentence": "Comentario literal más representativo del grupo.",
            "valid_count": 0,
            "discarded_count": 0
            }

            ---

            ## COMENTARIOS A ANALIZAR
            ${commentsFormatted}`;

        const response = await this.openai.chat.completions.create({
            model: 'gpt-4o', // El modelo "grande" y completo
            messages: [
                { role: 'system', content: 'Eres un analista Psicosocial experto en comportamiento digital boliviano.' },
                { role: 'user', content: prompt }
            ],
            temperature: 0.5, // Menor temperatura = más precisión y menos "alucinaciones"
            response_format: { type: 'json_object' }, // JSON garantizado por la API cuando el modelo responde con contenido,
            // pero no evita que el moderador de contenido de OpenAI intercepte el output y devuelva
            // una negativa en texto plano (ej. "Lo siento, no puedo...") — pasa con comentarios reales
            // sobre política/violencia, algo frecuente en el contenido boliviano que analizamos.
        });
        const rawContent = response.choices[0].message.content!;
        let objetoJson: any;
        try {
            objetoJson = JSON.parse(rawContent);
        } catch (e) {
            console.error(`[FeelingsService] La IA no devolvió JSON válido para trend ${trendId} (probable rechazo del moderador de contenido). Respuesta cruda: ${rawContent}`);
            objetoJson = {
                feeling: 'INFORMATIVO',
                trust: 0.1,
                summary: 'No se pudo analizar el sentimiento automáticamente (la IA rechazó el contenido).',
                representative_sentence: '',
                valid_count: 0,
                discarded_count: commentsArray.length,
            };
        }
        objetoJson.trend_id = trendId;
        const feeling = await this.saveFeelings(objetoJson);
        const updateTrend = await this.trendsService.updateTrend(trendId, feeling);
        return { feeling, updateTrend };
    }
}
