import { RoutePage } from '@/components/pages/route-page';

export function generateStaticParams() {
  return [{ slug: '_' }];
}

export default function NewsDetail() {
  return <RoutePage page="news-detail" />;
}
