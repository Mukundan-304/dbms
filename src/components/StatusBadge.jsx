const styles = {
  COMPLETED: 'status-green',
  ASSIGNED: 'status-blue',
  IN_PROGRESS: 'status-violet',
  CANCELLED: 'status-red',
  PENDING: 'status-amber',
  PAID: 'status-green',
  REFUNDED: 'status-slate',
  FAILED: 'status-red',
  AVAILABLE: 'status-green',
  ON_TRIP: 'status-blue',
  OFFLINE: 'status-slate',
  MAINTENANCE: 'status-amber',
};

export default function StatusBadge({ status }) {
  return <span className={`status-badge ${styles[status] || 'status-slate'}`}>{status?.replace('_', ' ') || 'Unknown'}</span>;
}
