export type Market = 'all' | 'tn' | 'tn-remote' | 'regional';
type Place = { country?: string; workMode: string; location: string };
export function inMarket(item: Place, market: string) {
  if (market === 'all') return true;
  const local = item.country
    ? item.country === 'TN'
    : /\b(tunisia|tunisie|tn|tunis|ariana|ben arous|manouba|sousse|sfax|bizerte)\b|تونس/i.test(
        item.location,
      );
  if (market === 'regional')
    return (
      !local &&
      item.workMode === 'remote' &&
      /\b(emea|worldwide|africa|global)\b/i.test(item.location) &&
      !/exclu|except|only in/i.test(item.location)
    );
  return (
    local &&
    (market === 'tn-remote'
      ? item.workMode === 'remote'
      : item.workMode !== 'remote')
  );
}
