// Helpers de álgebra vectorial simple sobre embeddings (arrays de números planos), compartidos
// entre TrendsService (reparación de microgrupos huérfanos) y ReportsService (heatmap de
// cercanía semántica entre tendencias) — antes vivían duplicados en cada archivo.

export function cosineSimilarity(a: number[], b: number[]): number {
    let dot = 0, na = 0, nb = 0;
    for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
    return dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-10);
}

export function centroid(vectores: number[][]): number[] | null {
    if (vectores.length === 0) return null;
    const dim = vectores[0].length;
    const suma = new Array(dim).fill(0);
    for (const v of vectores) {
        for (let i = 0; i < dim; i++) suma[i] += v[i];
    }
    return suma.map(x => x / vectores.length);
}
