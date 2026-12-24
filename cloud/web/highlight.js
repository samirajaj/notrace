// Track offsets in the original text. Notifications are plain text, including any markup.
function folded(text) {
  const offsets = [];
  let key = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (/[ـً-ٰٟ]/.test(c) || (/\s/.test(c) && key.endsWith(' '))) continue;
    const value = /[أإآٱ]/.test(c)
      ? 'ا'
      : /[٠-٩۰-۹]/.test(c)
      ? String(c.charCodeAt(0) % 16)
      : /\s/.test(c)
      ? ' '
      : c.toLowerCase();
    for (let j = 0; j < value.length; j++) offsets.push(i);
    key += value;
  }
  offsets.push(text.length);
  return { key, offsets };
}
export function emphasize(element, query) {
  const value = element.textContent;
  if (!query || !value) return;
  const needle = folded(query).key.trim();
  if (!needle) return;
  const { key, offsets } = folded(value);
  const hit = key.indexOf(needle);
  if (hit < 0) return;
  const begin = offsets[hit],
    end = offsets[hit + needle.length];
  const mark = document.createElement('mark');
  mark.textContent = value.slice(begin, end);
  element.replaceChildren(value.slice(0, begin), mark, value.slice(end));
}

export function sensitive(entry) {
  const { key } = folded(entry.title + ' ' + entry.body);
  return (
    (/[0-9]{4}/.test(key) &&
      /verification code|one-time|otp|رمز التحقق|رمز الدخول|رمز التاكيد/.test(
        key,
      )) ||
    /خصم مبلغ|رصيدك|تحويل مبلغ|debited|payment received/.test(key)
  );
}
