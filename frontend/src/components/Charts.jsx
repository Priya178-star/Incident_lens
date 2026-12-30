import { formatDuration } from "../utils/format";

export function WeeklyTrendChart({ data = [] }) {
  if (!data.length) {
    return (
      <div style={{ color: "var(--text-muted)", fontSize: 13, padding: "24px 0" }}>
        No incident activity recorded in the last 6 weeks.
      </div>
    );
  }

  const maxCount = Math.max(...data.map((d) => d.count), 1);

  return (
    <div>
      <svg viewBox="0 0 420 175" style={{ width: "100%", height: 175 }} role="img" aria-label="Weekly incident volume chart">
        {[0, 0.5, 1].map((pct) => {
          const y = 135 - pct * 105;
          return (
            <g key={pct}>
              <line
                x1="28"
                y1={y}
                x2="405"
                y2={y}
                stroke="var(--border)"
                strokeDasharray={pct === 0 ? undefined : "3 4"}
              />
              <text x="4" y={y + 4} fill="var(--text-muted)" fontSize="10" fontFamily="JetBrains Mono, monospace">
                {Math.round(pct * maxCount)}
              </text>
            </g>
          );
        })}

        {data.map((item, idx) => {
          const slotWidth = 370 / Math.max(data.length, 1);
          const barWidth = Math.min(38, slotWidth * 0.52);
          const x = 35 + idx * slotWidth + (slotWidth - barWidth) / 2;
          const totalHeight = Math.max(6, (item.count / maxCount) * 105);
          const highHeight = (item.highSeverity / maxCount) * 105;

          return (
            <g key={`${item.year}-${item.label}`}>
              <rect
                x={x}
                y={135 - totalHeight}
                width={barWidth}
                height={totalHeight}
                rx="5"
                fill="var(--brand)"
                opacity="0.88"
              />
              {highHeight > 0 && (
                <rect
                  x={x}
                  y={135 - highHeight}
                  width={barWidth}
                  height={highHeight}
                  rx="4"
                  fill="#ef4444"
                />
              )}
              <text
                x={x + barWidth / 2}
                y={135 - totalHeight - 6}
                textAnchor="middle"
                fill="var(--text-secondary)"
                fontSize="10.5"
                fontWeight="600"
                fontFamily="JetBrains Mono, monospace"
              >
                {item.count}
              </text>
              <text
                x={x + barWidth / 2}
                y={156}
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize="11"
                fontFamily="JetBrains Mono, monospace"
              >
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div style={{ display: "flex", gap: 16, fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <span style={{ width: 9, height: 9, borderRadius: 3, background: "var(--brand)" }} />
          All incidents
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <span style={{ width: 9, height: 9, borderRadius: 3, background: "#ef4444" }} />
          High severity (P1/P2)
        </span>
      </div>
    </div>
  );
}

export function SeverityBreakdown({ data = [] }) {
  const max = Math.max(...data.map((d) => d.count), 1);
  const colors = {
    P1: "#dc2626",
    P2: "#ea580c",
    P3: "#ca8a04",
    P4: "#2563eb",
  };

  return (
    <div>
      {data.map((row) => (
        <div key={row.severity} className="bar-row">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span className="mono" style={{ fontWeight: 700, color: colors[row.severity] }}>
              {row.severity}
            </span>
            <span style={{ color: "var(--text-muted)", fontSize: 11.5 }}>
              {row.avgMttrMinutes ? formatDuration(row.avgMttrMinutes) : "—"}
            </span>
          </div>
          <div className="bar-track">
            <div
              className="bar-fill"
              style={{
                width: `${(row.count / max) * 100}%`,
                background: colors[row.severity] || "var(--brand)",
              }}
            />
          </div>
          <div className="mono" style={{ textAlign: "right", fontWeight: 600 }}>
            {row.count}
          </div>
        </div>
      ))}
    </div>
  );
}
