export function MetricCard({ label, value, hint, icon: Icon, accent }) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span>{label}</span>
        {Icon && (
          <span
            className="metric-icon"
            style={accent ? { color: accent, background: `${accent}1a` } : undefined}
          >
            <Icon size={16} />
          </span>
        )}
      </div>
      <div className="metric-value mono">{value}</div>
      {hint && <div className="metric-hint">{hint}</div>}
    </div>
  );
}
