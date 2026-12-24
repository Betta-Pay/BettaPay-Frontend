import type { SorobanInvocation } from '@/lib/stellar/sorobanInvocation';
import { DetailList, DetailRow, DetailSection, HashValue } from './DetailLayout';
import { PayloadInspector } from './PayloadInspector';

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

/**
 * `JSON.stringify` for decoded contract values: bigints become strings and byte
 * arrays hex, at any depth. Bytes are read from the holder because `Buffer`
 * has a `toJSON` that runs before the replacer sees the value.
 */
export function stringifySorobanValue(value: unknown, space?: number): string {
  try {
    return (
      JSON.stringify(
        value,
        function (this: Record<string, unknown>, key, current: unknown) {
          const raw = this[key];
          if (typeof raw === 'bigint') return raw.toString();
          if (ArrayBuffer.isView(raw)) {
            return toHex(new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength));
          }
          return current;
        },
        space,
      ) ?? String(value)
    );
  } catch {
    return String(value);
  }
}

/** Decoded contract call plus its JSON / envelope XDR source (issue #793). */
export function SorobanInvocationSection({
  invocation,
  envelopeXdr,
}: {
  invocation: SorobanInvocation;
  envelopeXdr: string;
}) {
  return (
    <DetailSection title="Contract Invocation">
      <DetailList>
        <DetailRow label="Contract ID" copyValue={invocation.contractId}>
          <HashValue value={invocation.contractId} />
        </DetailRow>
        <DetailRow label="Function">
          <span className="font-mono text-xs">{invocation.functionName}</span>
        </DetailRow>
        {invocation.args.map((arg, i) => {
          const text =
            typeof arg === 'string' || typeof arg === 'bigint'
              ? String(arg)
              : stringifySorobanValue(arg);
          return (
            <DetailRow key={i} label={`Arg ${i + 1}`} copyValue={text}>
              <span className="line-clamp-3 font-mono text-xs tabular-nums" title={text}>
                {text}
              </span>
            </DetailRow>
          );
        })}
        {invocation.args.length === 0 && <DetailRow label="Arguments">None</DetailRow>}
      </DetailList>
      <PayloadInspector
        label="Invocation source"
        views={[
          { format: 'JSON', content: stringifySorobanValue(invocation, 2) },
          { format: 'XDR', content: envelopeXdr, wrap: true },
        ]}
      />
    </DetailSection>
  );
}
