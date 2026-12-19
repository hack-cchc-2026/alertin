// Una sola definición de «esto trae un monto» (C4) para la memoria, la conversación libre y la voz.
// Mejor tapar de más que filtrar un costo a un cargo que no lo ve (regla 1). Los años (19xx/20xx) no cuentan.
export const MONTO = /\$\s?\d|\b\d{1,3}(\.\d{3})+\b|\b(?!(?:19|20)\d{2}\b)\d{4,}\b|\d+([.,]\d+)?\s?(mm|k)\b|\b(pesos|clp|uf|usd|d[oó]lares?|lucas?|millones?|mill[oó]n|mil)\b/i;
