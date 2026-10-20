'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { OwnedPropertySchema, type OwnedProperty } from '@luxora/contracts';
import { auth, useAuth } from '../../../components/auth-provider';
import { PropertyForm } from '../../../components/property-form';
import { RoleGate } from '../../../components/role-gate';
import { Card, ErrorState, Skeleton } from '../../../components/ui';

export default function EditPropertyPage() {
  const { id } = useParams<{ id: string }>();
  const { session, ready } = useAuth();
  const [property, setProperty] = useState<OwnedProperty | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!ready || !session || session.user.role !== 'builder') return;
    let active = true;
    auth
      .request(`/properties/${id}/owner`)
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.error?.message ?? 'Listing could not be loaded.');
        return OwnedPropertySchema.parse(body.data);
      })
      .then((value) => {
        if (active) setProperty(value);
      })
      .catch((reason: unknown) => {
        if (active)
          setError(reason instanceof Error ? reason.message : 'Listing could not be loaded.');
      });
    return () => {
      active = false;
    };
  }, [id, ready, session]);
  return (
    <RoleGate role="builder">
      {!property && !error && <Skeleton label="Loading listing" />}
      {error && <ErrorState title="Listing unavailable">{error}</ErrorState>}
      {property && (
        <>
          <Card>
            <p>
              Changes are saved as a proposal. Your current listing remains unchanged until an admin
              approves them.
            </p>
            {property.pendingEdit && (
              <p role="status">An edit request is already waiting for review.</p>
            )}
            {property.pendingDeletion && (
              <p role="alert">This listing has a deletion request and cannot be edited.</p>
            )}
          </Card>
          {!property.pendingEdit && !property.pendingDeletion && (
            <PropertyForm initial={property} propertyId={property.id} />
          )}
        </>
      )}
    </RoleGate>
  );
}
