import type { Metadata } from "next";
import { getAddress, isAddress, type Address } from "viem";
import { notFound } from "next/navigation";
import { PlayerStats } from "@/components/PlayerStats";
import { PageTitle } from "@/components/ui";
import { shortAddr } from "@/lib/format";

type Props = { params: Promise<{ address: string }>; searchParams: Promise<{ d?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { address } = await params;
  const { d } = await searchParams;
  if (!isAddress(address)) return {};
  const a = getAddress(address);
  const img = `/api/og?addr=${a}&d=${(d ?? "").replace(/[^0-9]/g, "").slice(0, 8)}`;
  const title = `${shortAddr(a)} on NextOpen`;
  return {
    title,
    description: "Daily calls on the opening bell, settled onchain by Chainlink on Base.",
    openGraph: { title, images: [{ url: img, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, images: [img] },
  };
}

export default async function SharePage({ params }: Props) {
  const { address } = await params;
  if (!isAddress(address)) notFound();
  const a = getAddress(address) as Address;
  return (
    <>
      <PageTitle sub="Daily calls on the opening bell, settled onchain by Chainlink on Base.">{shortAddr(a)}</PageTitle>
      <PlayerStats address={a} own={false} />
      <a href="/" className="mt-6 flex h-12 w-full items-center justify-center rounded-xl border border-line-strong bg-ink-2 text-[15px]">Make your own call</a>
    </>
  );
}
