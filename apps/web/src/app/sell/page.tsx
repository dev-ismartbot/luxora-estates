import { PropertyForm } from '../../components/property-form';
import { RoleGate } from '../../components/role-gate';

export default function SellPage() {
  return (
    <RoleGate role="builder" title="Create a listing">
      <PropertyForm />
    </RoleGate>
  );
}
