import { AgencyProfilePage } from '../../../components/agency-profile-page';

export default async function AgencyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AgencyProfilePage key={id} id={id} />;
}
