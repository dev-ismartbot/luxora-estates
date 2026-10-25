import { RoleGate } from '../../components/role-gate';
import { ViewingRequests } from '../../components/viewing-requests';

export default function ViewingRequestsPage() {
  return (
    <RoleGate role="builder" title="Viewing requests">
      <ViewingRequests />
    </RoleGate>
  );
}
