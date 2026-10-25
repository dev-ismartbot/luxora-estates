'use client';
import type { PublicBuilder } from '@luxora/contracts';
import { Avatar, AvatarImage, AvatarFallback } from './ui/avatar';
import { apiBase } from '../lib/api-config';

export function PublicBuilderAvatar({
  builder,
  large = false,
}: {
  builder: PublicBuilder;
  large?: boolean;
}) {
  const name = builder.company?.trim() || builder.name;
  let src: string | undefined;
  try {
    if (builder.photoUrl) src = new URL(builder.photoUrl, `${apiBase}/`).toString();
  } catch {
    /* Keep the initials fallback. */
  }
  return (
    <Avatar className={large ? 'agency-avatar agency-avatar-large' : 'agency-avatar'}>
      <AvatarImage src={src} alt="" />
      <AvatarFallback>
        {name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((word) => word[0])
          .join('')
          .toUpperCase() || 'L'}
      </AvatarFallback>
    </Avatar>
  );
}
