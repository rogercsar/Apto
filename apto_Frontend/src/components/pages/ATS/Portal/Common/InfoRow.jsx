export function InfoRow({ label, value }) {
  return (
    <div>
      <p className="text-xs text-slate-500 uppercase tracking-wide">{label}</p>
      <p className="font-medium text-sm mt-1">{value || '-'}</p>
    </div>
  )
}
