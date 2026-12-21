import { Activity } from 'lucide-react';
import type { ServerStatus } from '@/lib/types';
import { Badge } from '@/components/ui/badge';

export function StatusBadge({ status }: { status?: ServerStatus }) {
  if (!status) {
    return <Badge><span className="size-1.5 rounded-full bg-slate-500" /> Checking status</Badge>;
  }
  return (
    <Badge className={status.online ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300' : 'border-amber-400/25 bg-amber-400/10 text-amber-200'}>
      <Activity size={12} />
      {status.online ? 'Online' : 'Under construction'}
      {status.online ? ` · ${status.players}/${status.maxPlayers}` : ''}
    </Badge>
  );
}
