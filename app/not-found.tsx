import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-3xl items-center justify-center px-4 py-16">
      <Card className="w-full p-8 text-center">
        <p className="eyebrow">404 · Not found</p>
        <h1 className="mt-3 text-4xl font-black text-white">This route does not exist.</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-muted">The page may have moved, or the address may be incorrect.</p>
        <Link href="/" className="mt-7 inline-flex"><Button>Return home</Button></Link>
      </Card>
    </main>
  );
}
