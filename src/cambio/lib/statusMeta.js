export const STATUS_META = {
  rascunho: { label: 'Rascunho', className: 'border-border bg-muted text-muted-foreground' },
  emitida: { label: 'Emitida', className: 'border-blue-500/30 bg-blue-500/10 text-blue-500' },
  aceita: { label: 'Aceita', className: 'border-positive/30 bg-positive/10 text-positive' },
  expirada: { label: 'Expirada', className: 'border-warning/30 bg-warning/10 text-warning' },
  liquidada: { label: 'Liquidada', className: 'border-purple-500/30 bg-purple-500/10 text-purple-500' },
  cancelada: { label: 'Cancelada', className: 'border-negative/30 bg-negative/10 text-negative' },
};

export const STATUS_OPTIONS = Object.keys(STATUS_META);