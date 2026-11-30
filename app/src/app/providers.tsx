"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { createConfig, http, WagmiProvider } from "wagmi";
import { baseAccount, injected } from "wagmi/connectors";
import { CHAIN, SITE_URL } from "@/lib/config";

const rpc = process.env.NEXT_PUBLIC_RPC_URL || undefined;

export const wagmiConfig = createConfig({
  chains: [CHAIN],
  connectors: [
    baseAccount({ appName: "NextOpen", appLogoUrl: `${SITE_URL}/icon-512.png` }),
    injected({ shimDisconnect: true }),
  ],
  transports: { [CHAIN.id]: http(rpc) },
  ssr: true,
});

export function Providers({ children }: { children: ReactNode }) {
  const [qc] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 20_000, retry: 2 } } }));
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    </WagmiProvider>
  );
}
