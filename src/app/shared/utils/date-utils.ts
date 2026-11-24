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

/**
 * Formata uma string de horário ('HH:mm:ss' ou 'HH:mm') exibindo apenas horas e minutos ('HH:mm').
 */
export function formatTimeShort(time?: string | null): string {
  if (!time) return '—';
  const trimmed = time.trim();
  if (!trimmed) return '—';
  const match = trimmed.match(/^(\d{2}:\d{2})(?::\d{2})?$/);
  if (match) return match[1];
  return trimmed.length >= 5 && trimmed[2] === ':' ? trimmed.slice(0, 5) : trimmed;
}
