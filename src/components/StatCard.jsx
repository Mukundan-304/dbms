export default function StatCard({ label, value, note, icon: Icon, tone = 'ink' }) {
  return (
    <article className="stat-card">
      <div className="stat-card-top">
        <span>{label}</span>
        <span className={`stat-icon tone-${tone}`}><Icon size={18} strokeWidth={1.8} /></span>
      </div>
      <strong className="stat-value">{value}</strong>
      <span className="stat-note">{note}</span>
    </article>
  );
}
