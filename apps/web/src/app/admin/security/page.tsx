import { RoleGate } from '../../../components/role-gate';
import { AdminSecurity } from '../../../components/admin-security';
export default function Page() {
  return (
    <RoleGate role="admin" allowMfaSetup>
      <AdminSecurity />
    </RoleGate>
  );
}
