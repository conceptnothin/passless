// All keys for one portfolio use the same Redis cluster slot.
export const reserve = `
local wait = redis.call('TTL', KEYS[1])
for i = 2, #KEYS do
  if tonumber(redis.call('GET', KEYS[i]) or '0') >= tonumber(ARGV[i]) then
    wait = math.max(wait, redis.call('TTL', KEYS[i]))
  end
end
if wait >= 0 then return math.max(wait, 1) end
for i = 2, #KEYS do
  if redis.call('INCR', KEYS[i]) == 1 then redis.call('EXPIRE', KEYS[i], 3600) end
end
redis.call('SET', KEYS[1], ARGV[1], 'EX', 60)
return 0`;

// Only replace a working code once the new message has been accepted.
export const issue = `
if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
redis.call('HSET', KEYS[2], 'id', ARGV[1], 'digest', ARGV[2], 'remaining', 5)
redis.call('EXPIRE', KEYS[2], 600)
return 1`;

export const redeem = `
if redis.call('HGET', KEYS[1], 'id') ~= ARGV[1] then return 0 end
if redis.call('HGET', KEYS[1], 'digest') ~= ARGV[2] then
  if redis.call('HINCRBY', KEYS[1], 'remaining', -1) <= 0 then redis.call('DEL', KEYS[1]) end
  return 0
end
redis.call('DEL', KEYS[1])
return 1`;

export type Run = (
  script: string,
  keys: string[],
  args: string[],
) => Promise<number>;

export function redis(url: string, token: string, namespace: string) {
  if (new URL(url).protocol !== "https:" || !token)
    throw Error("Check Upstash credentials");
  return async (
    script: string,
    keys: string[],
    args: string[],
    allowTicket = false,
  ) => {
    const response = await fetch(url, {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(5000),
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        "EVAL",
        script,
        keys.length.toString(),
        ...keys.map((key) => "passless:{" + namespace + "}:" + key),
        ...args,
      ]),
    });
    if (response.ok) {
      const data = await response.json();
      if (
        allowTicket &&
        typeof data.result === "string" &&
        /^\d{13}\.[0-9a-f]{64}$/.test(data.result)
      )
        return data.result;
      if (Number.isSafeInteger(data.result)) return data.result;
    }
    throw Error("Check Upstash connection and permissions");
  };
}

// Process-local substitute for the loopback demo only.
const memory = new Map<
  string,
  { expires: number; value: string; remaining?: number }
>();
export const local: Run = async (script, keys, args) => {
  const now = Date.now();
  for (const [key, item] of memory) if (item.expires <= now) memory.delete(key);
  const current = memory.get(keys[0]);
  if (script === reserve) {
    if (current) return Math.ceil((current.expires - now) / 1000);
    memory.set(keys[0], { expires: now + 60000, value: args[0] });
    return 0;
  }
  if (current?.value !== args[0]) return 0;
  if (script === issue) {
    memory.set(keys[1], {
      expires: now + 600000,
      value: args[0],
      remaining: 5,
    });
    memory.set(keys[1] + ":digest", { expires: now + 600000, value: args[1] });
    return 1;
  }
  if (script !== redeem || !current.remaining) return 0;
  const match = memory.get(keys[0] + ":digest")?.value === args[1];
  if (match || --current.remaining === 0) {
    memory.delete(keys[0]);
    memory.delete(keys[0] + ":digest");
  }
  return match ? 1 : 0;
};
