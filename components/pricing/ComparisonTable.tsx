import { Check, Minus } from 'lucide-react';
import { COMPARISON_ROWS, PRICING_TIERS } from '@/lib/pricing';
import type { ComparisonRow } from '@/lib/pricing';
import { cn } from '@/lib/utils';

function Cell({ value }: { value: ComparisonRow['starter'] }) {
  if (typeof value === 'boolean') {
    return value ? (
      <Check aria-label="Included" className="w-4 h-4 text-primary mx-auto" />
    ) : (
      <Minus aria-label="Not included" className="w-4 h-4 text-muted-foreground/40 mx-auto" />
    );
  }
  return <span className="text-xs text-foreground sm:text-sm">{value}</span>;
}

export function ComparisonTable() {
  const [category, setCategory] = useState('All categories');
  const [query, setQuery] = useState('');
  const [sortColumn, setSortColumn] = useState<ComparisonColumn>('category');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const rows = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return COMPARISON_DATA.filter((row) => {
      const matchesCategory = category === 'All categories' || row.category === category;
      const matchesQuery =
        !normalizedQuery || Object.values(row).some((value) => value.toLocaleLowerCase().includes(normalizedQuery));
      return matchesCategory && matchesQuery;
    }).sort((left, right) => {
      const result = left[sortColumn].localeCompare(right[sortColumn], undefined, {
        numeric: true,
        sensitivity: 'base',
      });
      return sortDirection === 'asc' ? result : -result;
    });
  }, [category, query, sortColumn, sortDirection]);

  const sortBy = (column: ComparisonColumn) => {
    if (sortColumn === column) {
      setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <p className="border-b border-border bg-muted/50 px-4 py-2 text-center text-xs text-muted-foreground md:hidden">
        Swipe the table sideways to compare every plan.
      </p>
      <div
        role="region"
        aria-label="Feature comparison table. Scroll horizontally to see every plan."
        tabIndex={0}
        className="max-h-[70vh] overflow-auto overscroll-x-contain focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <table className="w-full min-w-[560px] border-separate border-spacing-0 text-left sm:min-w-[640px]">
          <caption className="sr-only">Feature comparison across BettaPay pricing tiers</caption>
          <thead>
            <tr>
              <th
                scope="col"
                className="sticky left-0 top-0 z-30 w-36 min-w-[9rem] border-b border-r border-border bg-muted p-3 text-left text-xs font-semibold text-foreground sm:w-[30%] sm:p-4 sm:text-sm"
              >
                Features
              </th>
              {PRICING_TIERS.map((tier) => (
                <th
                  key={tier.id}
                  scope="col"
                  className={cn(
                    'sticky top-0 z-20 border-b border-border bg-muted p-3 text-center text-xs font-semibold sm:p-4 sm:text-sm',
                    tier.highlighted ? 'text-primary' : 'text-foreground',
                  )}
                >
                  {tier.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="[&>tr:last-child>*]:border-b-0">
            {COMPARISON_ROWS.map((row) => (
              <tr key={row.feature} className="group">
                <th
                  scope="row"
                  className="sticky left-0 z-10 border-b border-r border-border bg-card p-3 text-left text-xs font-medium text-muted-foreground transition-colors group-hover:bg-muted sm:p-4 sm:text-sm"
                >
                  {row.feature}
                </th>
                {PRICING_TIERS.map((tier) => (
                  <td
                    key={tier.id}
                    className={cn(
                      'border-b border-border p-3 text-center transition-colors sm:p-4',
                      tier.highlighted
                        ? 'bg-primary/[0.03] group-hover:bg-primary/[0.06]'
                        : 'group-hover:bg-muted/30',
                    )}
                  >
                    <Cell value={row[tier.id]} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
