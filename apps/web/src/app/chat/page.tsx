import type { Metadata } from 'next';
import { AdvisorPanel } from '../../components/chat-advisor';

export const metadata: Metadata = {
  title: 'Property advisor',
  description: 'Explore available properties with the Luxora Estates property advisor.',
};
export default function ChatPage() {
  return (
    <main className="container chat-page">
      <h1 className="sr-only">Luxora property advisor</h1>
      <AdvisorPanel />
    </main>
  );
}
