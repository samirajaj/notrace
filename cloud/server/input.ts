export type Data = Record<string, unknown>;

export class RequestError extends Error {
  status: number;
  constructor(status = 400) {
    super('Invalid request');
    this.status = status;
  }
}

export function object(input: unknown): Data {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new RequestError();
  }
  return input as Data;
}

export function integer(value: unknown, min = 0) {
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < min
  ) {
    throw new RequestError();
  }
  return value;
}

export function text(value: unknown, max: number) {
  if (typeof value !== 'string' || value.length > max || value.includes('\0')) {
    throw new RequestError();
  }
  return value;
}

export function parseEntry(raw: unknown) {
  const item = object(raw);
  const remote = text(item.remote, 32);
  if (!/^[0-9a-f]{32}$/.test(remote)) throw new RequestError();
  const revision = integer(item.revision, 1);
  if (item.deleted === true)
    return { remote, revision, deleted: true } as const;
  if (typeof item.favorite !== 'boolean') throw new RequestError();
  const posted = integer(item.posted, 1);
  if (posted > 8640000000000000) throw new RequestError();
  return {
    remote,
    revision,
    deleted: false,
    posted,
    package: text(item.package, 255),
    label: text(item.label, 256),
    title: text(item.title, 4096),
    body: text(item.body, 4096),
    expanded: text(item.expanded, 16384),
    favorite: Number(item.favorite),
    unread: Number(item.unread !== false),
    inbox: item.inbox,
  } as const;
}
