/**
 * Retorna a data no formato 'YYYY-MM-DD' utilizando o fuso horário local do navegador,
 * evitando discrepâncias de fuso horário que ocorrem com toISOString() após as 21h (UTC-3).
 */
export function formatLocalDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Retorna a data local atual no formato 'YYYY-MM-DD'.
 */
export function todayLocalDate(): string {
  return formatLocalDate(new Date());
}
