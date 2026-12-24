"use client";

import { useEffect, useState } from 'react';
import {
  decodeSorobanInvocation,
  fetchTransactionEnvelope,
  type SorobanInvocation,
} from '@/lib/stellar/sorobanInvocation';

export interface DecodedInvocation {
  invocation: SorobanInvocation;
  envelopeXdr: string;
}

/**
 * Fetches and decodes a transaction's Soroban contract call. `null` covers both
 * "not fetched yet" and "not a Soroban invocation", so ordinary payments render
 * without the contract section either way.
 */
export function useSorobanInvocation(
  txHash: string | null | undefined,
  network: string,
): DecodedInvocation | null {
  const [decoded, setDecoded] = useState<DecodedInvocation | null>(null);

  useEffect(() => {
    setDecoded(null);
    if (!txHash) return;

    let cancelled = false;
    fetchTransactionEnvelope(txHash, network).then((envelopeXdr) => {
      if (cancelled || !envelopeXdr) return;
      const invocation = decodeSorobanInvocation(envelopeXdr, network);
      if (invocation) setDecoded({ invocation, envelopeXdr });
    });

    return () => {
      cancelled = true;
    };
  }, [txHash, network]);

  return decoded;
}
