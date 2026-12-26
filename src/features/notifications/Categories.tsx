export const kinds = [
  'codes',
  'payments',
  'orders',
  'mail',
  'system',
  'other',
] as const;
export function hiddenPreview(kind: string | undefined, privateMode: boolean) {
  return privateMode || kind === 'codes' || kind === 'payments';
}
