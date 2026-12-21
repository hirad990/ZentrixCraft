import type { UserRole } from '@/lib/types';
import { Badge } from '@/components/ui/badge';

const styles: Record<UserRole, string> = {
  USER: 'text-slate-300',
  HELPER: 'border-sky-400/25 bg-sky-400/10 text-sky-300',
  MODERATOR: 'border-violet-400/25 bg-violet-400/10 text-violet-300',
  ADMIN: 'border-amber-400/25 bg-amber-400/10 text-amber-300',
  OWNER: 'border-fuchsia-400/25 bg-fuchsia-400/10 text-fuchsia-300'
};

export function RoleBadge({ role }: { role: UserRole }) {
  return <Badge className={styles[role]}>{role}</Badge>;
}
