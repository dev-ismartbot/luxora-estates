import { RoleGate } from '../../components/role-gate';
import { InventoryWorkspace } from '../../components/inventory-workspace';
export default function InventoryPage() {
  return (
    <RoleGate role="builder">
      <InventoryWorkspace />
    </RoleGate>
  );
}
