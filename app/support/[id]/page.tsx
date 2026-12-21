import { RoutePage } from '@/components/pages/route-page';

export function generateStaticParams() {
  return [{ id: '_' }];
}

export default function SupportDetail() {
  return <RoutePage page="support-detail" />;
}
