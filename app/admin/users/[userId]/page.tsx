import { RoutePage } from '@/components/pages/route-page';

export function generateStaticParams() {
  return [{ userId: '_' }];
}

export default function AdminUserDetail() {
  return <RoutePage page="admin-user-detail" />;
}
