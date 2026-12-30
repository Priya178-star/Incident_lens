export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty-state">
      {Icon && <Icon size={34} />}
      <h3>{title}</h3>
      {description && <p style={{ margin: "0 0 14px", fontSize: 13 }}>{description}</p>}
      {action}
    </div>
  );
}
