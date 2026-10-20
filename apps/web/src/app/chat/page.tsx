import type { Metadata } from 'next';
import { AdvisorPanel } from '../../components/chat-advisor';

export const metadata: Metadata = {
  title: 'Property advisor',
  description: 'Explore available homes with the Luxora Estates property advisor.',
};
export default function ChatPage() {
  return (
    <main className="container chat-page">
      <div className="chat-page-heading">
        <p className="eyebrow">Luxora Estates / Advisor</p>
        <h1>Your next chapter, thoughtfully found.</h1>
      </div>
      <AdvisorPanel />
    </main>
  );
}
