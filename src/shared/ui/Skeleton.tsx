/**
 * Placeholder rows shaped like the real list rows, shown while data loads so
 * the screen keeps its frame and does not jump when the data arrives
 * (performance audit 2026-12-20, rule 1). Screen readers hear one status.
 */
export function SkeletonRows({
  count = 6,
  avatar = true,
  label = 'جارٍ التحميل…',
}: {
  count?: number;
  avatar?: boolean;
  label?: string;
}) {
  return (
    <div role="status" aria-busy="true" data-skeleton="">
      <span className="sr-only">{label}</span>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="list-row skel-row" aria-hidden="true">
          {avatar && <span className="avatar skel" />}
          <span style={{ flex: '1 1 auto', minWidth: 0 }}>
            <span className="skel skel-line" style={{ width: `${55 + ((i * 17) % 30)}%` }} />
            <span
              className="skel skel-line skel-sub"
              style={{ width: `${30 + ((i * 11) % 20)}%` }}
            />
          </span>
          <span className="skel skel-line skel-amount" />
        </div>
      ))}
    </div>
  );
}

/** The statement's header frame (logo, name, balance) plus rows. */
export function StatementSkeleton({ name }: { name?: string }) {
  return (
    <div data-skeleton="">
      <section
        aria-hidden="true"
        style={{ padding: '4px var(--gutter) 14px', borderBottom: '2px solid var(--ink)' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="skel" style={{ width: 52, height: 52, borderRadius: 10 }} />
          <div style={{ flex: '1 1 auto', minWidth: 0 }}>
            {name ? (
              <h1 className="serif" style={{ margin: 0, fontSize: 26, lineHeight: 1.25 }}>
                {name}
              </h1>
            ) : (
              <span className="skel skel-line skel-title" />
            )}
            <span className="skel skel-line skel-sub" style={{ width: '40%' }} />
          </div>
        </div>
      </section>
      <SkeletonRows count={7} avatar={false} />
    </div>
  );
}
