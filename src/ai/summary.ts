export function validateSummary(value: unknown) {
  if (
    !value ||
    typeof value !== 'object' ||
    Object.keys(value).length !== 1 ||
    !('summary' in value) ||
    typeof value.summary !== 'string' ||
    !value.summary.trim() ||
    value.summary.length > 2000
  )
    throw new Error('Invalid summary');
  return { summary: value.summary.trim() };
}
