'use client';
import { useEffect, useRef, useState } from 'react';
import type { OwnedProperty } from '@luxora/contracts';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { NativeSelect } from './ui/native-select';
import { auth } from './auth-provider';
import { apiBase } from '../lib/api-config';

export type QueuedMedia = {
  key: string;
  file: File;
  mediaId?: string;
  progress?: number;
  error?: string;
  altText?: string;
  caption?: string;
  category?: 'exterior' | 'interior' | 'floor_plan' | 'video_tour' | 'other';
};
type MediaState = { selectedIds: string[]; files: QueuedMedia[]; order: string[] };
export function MediaPreview({
  file,
  url,
  kind,
  label,
}: {
  file?: File;
  url?: string;
  kind: string;
  label: string;
}) {
  const [local, setLocal] = useState<string>();
  const [failed, setFailed] = useState(false);
  const remote = url ? new URL(url, apiBase) : undefined;
  const base = new URL(apiBase);
  const protectedUrl =
    !!remote &&
    remote.origin === base.origin &&
    remote.pathname.startsWith(`${base.pathname}/media/`);
  useEffect(() => {
    let active = true;
    let objectUrl: string | undefined;
    const source = file
      ? Promise.resolve(file)
      : url && protectedUrl
        ? auth
            .request(new URL(url, apiBase).pathname.replace(new URL(apiBase).pathname, ''))
            .then((response) => {
              if (!response.ok) throw new Error('Preview unavailable');
              return response.blob();
            })
        : null;
    void source
      ?.then((blob) => {
        if (active) {
          objectUrl = URL.createObjectURL(blob);
          setLocal(objectUrl);
        }
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file, url, protectedUrl]);
  const src = local ?? (!protectedUrl && url ? new URL(url, apiBase).toString() : undefined);
  if (!src)
    return (
      <div className="media-preview-placeholder" role="status">
        {failed ? 'Preview unavailable.' : 'Loading preview…'}
      </div>
    );
  return kind === 'video' ? (
    <video src={src} controls preload="metadata" aria-label={label} />
  ) : (
    <img src={src} alt={label} />
  );
}
export function ListingMediaManager({
  existing = [],
  state,
  onChange,
  disabled = false,
}: {
  existing?: OwnedProperty['media'];
  state: MediaState;
  onChange: (state: MediaState) => void;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const entries = state.order.flatMap<{
    key: string;
    label: string;
    kind: string;
    queued?: QueuedMedia;
    attached?: OwnedProperty['media'][number];
  }>((key) => {
    const queued = state.files.find((file) => file.key === key);
    const attached = existing.find(
      (file) => file.id === key && state.selectedIds.includes(file.id),
    );
    if (queued)
      return [
        {
          key,
          label: queued.file.name,
          kind: queued.file.type.startsWith('video/') ? 'video' : 'image',
          queued,
          attached: undefined,
        },
      ];
    if (attached)
      return [
        {
          key,
          label: `${attached.kind === 'image' ? 'Photo' : 'Video'} ${entriesIndex(key)}`,
          kind: attached.kind,
          attached,
          queued: undefined,
        },
      ];
    return [];
  });
  function entriesIndex(key: string) {
    return state.order.indexOf(key) + 1;
  }
  function add(files: File[]) {
    if (disabled) return;
    setError('');
    const additions: QueuedMedia[] = [];
    for (const file of files) {
      const key = `file:${file.name}:${file.size}:${file.lastModified}`;
      if (
        state.files.some((item) => item.key === key) ||
        additions.some((item) => item.key === key)
      )
        continue;
      if (
        !['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'].includes(file.type)
      ) {
        setError(`${file.name}: use JPEG, PNG, WebP, MP4 or WebM.`);
        continue;
      }
      if (file.size > 30 * 1024 * 1024) {
        setError(`${file.name}: the limit is 30 MiB per file.`);
        continue;
      }
      if (entries.length + additions.length >= 15) {
        setError('A listing supports up to 15 files. Remove a file before adding another.');
        break;
      }
      additions.push({ key, file });
    }
    onChange({
      ...state,
      files: [...state.files, ...additions],
      order: [...state.order, ...additions.map((item) => item.key)],
    });
  }
  function move(index: number, delta: number) {
    const order = [...state.order];
    const to = index + delta;
    if (to < 0 || to >= order.length) return;
    [order[index], order[to]] = [order[to]!, order[index]!];
    onChange({ ...state, order });
  }
  return (
    <div className="media-workspace">
      <div
        className="media-dropzone"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          add(Array.from(event.dataTransfer.files));
        }}
      >
        <strong>Build your property gallery</strong>
        <p>Add several photos or videos, then arrange them. The first image is your cover.</p>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={() => input.current?.click()}
        >
          Choose photos and videos
        </Button>
        <Input
          ref={input}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
          aria-label="Add property photos and videos"
          disabled={disabled}
          className="sr-only"
          onChange={(event) => {
            add(Array.from(event.target.files ?? []));
            event.target.value = '';
          }}
        />
        <small>{entries.length} / 15 files · JPEG, PNG, WebP, MP4, WebM · 30 MiB each</small>
      </div>
      {error && (
        <p role="alert" className="field-error">
          {error}
        </p>
      )}
      <ol className="media-queue" aria-label="Gallery order">
        {entries.map((entry, index) => (
          <li key={entry.key} className="media-queue-item">
            <MediaPreview
              file={entry.queued?.file}
              url={entry.attached?.url}
              kind={entry.kind}
              label={entry.label}
            />
            <strong>{entry.label}</strong>
            <small>
              {entry.kind === 'image' &&
              entries.find((item) => item.kind === 'image')?.key === entry.key
                ? 'Cover photo'
                : entry.kind === 'video'
                  ? 'Video tour'
                  : `Photo ${index + 1}`}
            </small>
            {entry.queued?.progress !== undefined && (
              <progress
                max="100"
                value={entry.queued.progress}
                aria-label={`Upload progress for ${entry.label}`}
              />
            )}
            {entry.queued?.error && <p role="alert">{entry.queued.error}</p>}
            {entry.queued && (
              <>
                <label>
                  Image description
                  <Input
                    value={entry.queued.altText ?? ''}
                    maxLength={250}
                    disabled={disabled}
                    placeholder="Describe this photo for accessibility"
                    onChange={(event) =>
                      onChange({
                        ...state,
                        files: state.files.map((item) =>
                          item.key === entry.key ? { ...item, altText: event.target.value } : item,
                        ),
                      })
                    }
                  />
                </label>
                <label>
                  Caption
                  <Input
                    value={entry.queued.caption ?? ''}
                    maxLength={500}
                    disabled={disabled}
                    onChange={(event) =>
                      onChange({
                        ...state,
                        files: state.files.map((item) =>
                          item.key === entry.key ? { ...item, caption: event.target.value } : item,
                        ),
                      })
                    }
                  />
                </label>
                <label>
                  Category
                  <NativeSelect
                    value={
                      entry.queued.category ?? (entry.kind === 'video' ? 'video_tour' : 'other')
                    }
                    disabled={disabled}
                    onChange={(event) =>
                      onChange({
                        ...state,
                        files: state.files.map((item) =>
                          item.key === entry.key
                            ? { ...item, category: event.target.value as QueuedMedia['category'] }
                            : item,
                        ),
                      })
                    }
                  >
                    <option value="exterior">Exterior</option>
                    <option value="interior">Interior</option>
                    <option value="floor_plan">Floor plan</option>
                    <option value="video_tour">Video tour</option>
                    <option value="other">Other</option>
                  </NativeSelect>
                </label>
              </>
            )}
            <div className="media-item-actions">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={disabled || index === 0}
                aria-label={`Move ${entry.label} earlier`}
                onClick={() => move(index, -1)}
              >
                Earlier
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={disabled || index === entries.length - 1}
                aria-label={`Move ${entry.label} later`}
                onClick={() => move(index, 1)}
              >
                Later
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={disabled}
                aria-label={`Remove ${entry.label}`}
                onClick={() =>
                  onChange({
                    selectedIds: state.selectedIds.filter(
                      (id) => id !== (entry.queued?.mediaId ?? entry.key),
                    ),
                    files: state.files.filter((file) => file.key !== entry.key),
                    order: state.order.filter((key) => key !== entry.key),
                  })
                }
              >
                Remove
              </Button>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
