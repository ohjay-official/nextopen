export const shortAddr = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export function usd(priceE8: string | null | undefined) {
  if (!priceE8) return "—";
  const v = Number(BigInt(priceE8)) / 1e8;
  return v.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function pctMove(fromE8: string, toE8: string) {
  const a = Number(BigInt(fromE8));
  const b = Number(BigInt(toE8));
  if (a === 0) return "0.00%";
  const p = ((b - a) / a) * 100;
  return `${p >= 0 ? "+" : ""}${p.toFixed(2)}%`;
}

export const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);
