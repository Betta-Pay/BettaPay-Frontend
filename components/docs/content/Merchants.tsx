import { merchantEndpoints } from '@/lib/docs/endpoints';
import { EndpointBlock } from '../EndpointBlock';
import { SectionShell, P, Code } from './primitives';

/** "Merchants" — CRUD for merchant profiles. */
export function Merchants() {
  return (
    <SectionShell
      id="merchants"
      lead="A merchant is the account that owns payments and settlements. The merchant your JWT acts as is fixed by the merchantId claim in the token."
    >
      <P>
        All merchant routes require a Bearer JWT and only ever read or mutate the merchant you own.
        Attempting to access another merchant returns <Code>403 FORBIDDEN</Code>.
      </P>
      <div className="space-y-8">
        {merchantEndpoints.map((endpoint) => (
          <EndpointBlock key={endpoint.id} endpoint={endpoint} />
        ))}
      </div>
    </SectionShell>
  );
}
