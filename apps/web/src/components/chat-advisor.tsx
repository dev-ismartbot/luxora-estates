'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { PropertyCard, PropertyDetail } from '@luxora/contracts';
import { useChat } from './chat-provider';
import { Button, Dialog } from './ui';
import { Textarea } from './ui/textarea';
import { ArrowUp, ArrowUpRight, MessageSquare, Plus, Square } from 'lucide-react';
import { FavoriteButton } from './favorites';
import { Price, useCurrency } from './currency';
import { formatPrice } from '../lib/price';
import type { ChatTurn } from '../lib/chat-store';
import { displayPrice } from './property-cards';
import { AppointmentRequestForm } from './appointment-request-form';
import { getProperty, DiscoveryRequestError } from '../lib/discovery';
import { apiBase } from '../lib/api-config';
import { chatWhatsAppUrl } from '../lib/chat-store';

function safeMedia(path: string) {
  try {
    const url = new URL(path, apiBase);
    return ['http:', 'https:'].includes(url.protocol) ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}
function ChatProperty({
  property,
  index,
  fromHistory,
  detail,
  matchLabels = [],
  onCompare,
  selected = false,
  expanded = false,
}: {
  property: PropertyCard;
  index: number;
  fromHistory?: boolean;
  detail?: PropertyDetail;
  matchLabels?: string[];
  onCompare?: () => void;
  selected?: boolean;
  expanded?: boolean;
}) {
  const [showDetails, setShowDetails] = useState(expanded);
  const { currency } = useCurrency();
  const [unavailable, setUnavailable] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [visit, setVisit] = useState<PropertyDetail | null>(null),
    [whatsApp, setWhatsApp] = useState<string | null>(null);
  const [visitRequested, setVisitRequested] = useState(false);
  const price = displayPrice(property),
    image = property.coverMedia?.kind === 'image' ? safeMedia(property.coverMedia.url) : undefined;
  async function act(kind: 'visit' | 'whatsapp') {
    if (busy) return;
    setBusy(true);
    setError('');
    setWhatsApp(null);
    try {
      const fresh = await getProperty(property.id);
      if (kind === 'visit') setVisit(fresh);
      else {
        const url = fresh.builder.phone
          ? chatWhatsAppUrl(fresh.builder.phone, fresh, window.location.origin)
          : null;
        if (url) setWhatsApp(url);
        else setError('A WhatsApp contact is not available for this listing.');
      }
    } catch (reason) {
      if (reason instanceof DiscoveryRequestError && reason.status === 404) setUnavailable(true);
      setError(
        'This listing could not be checked. It may be unavailable; please try opening its details.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <article
      className={`chat-property${unavailable ? ' chat-property-unavailable' : ''}`}
      aria-label={`Property ${index + 1}: ${property.title}`}
    >
      {image ? (
        <div className="chat-property-visual">
          <img
            src={image}
            alt={property.coverMedia?.altText || property.title}
            className="chat-property-image"
            loading="lazy"
          />
          {property.coverMedia?.caption && (
            <p className="chat-media-caption">{property.coverMedia.caption}</p>
          )}
        </div>
      ) : (
        <div className="chat-photo-placeholder">No photo available</div>
      )}
      <div className="chat-property-body">
        <div className="chat-property-heading">
          <span className="eyebrow">
            {String(index + 1).padStart(2, '0')} / {property.propertyType}
          </span>
          {!unavailable && <FavoriteButton propertyId={property.id} />}
        </div>
        <p className="chat-property-price">
          {price ? <Price price={price} approximate /> : 'Price unavailable'}
        </p>
        {price &&
          price.kind !== 'legacy' &&
          price.kind !== 'contact' &&
          price.currency !== currency && (
            <p className="chat-original-price">Original asking price: {formatPrice(price)}</p>
          )}
        <h3>
          <Link href={`/property/${property.id}`}>{property.title}</Link>
        </h3>
        <p className="muted">
          {property.city}, {property.country} · {property.bedrooms}{' '}
          {property.bedrooms === 1 ? 'bed' : 'beds'} · {property.bathrooms}{' '}
          {property.bathrooms === 1 ? 'bath' : 'baths'}
        </p>
        {detail?.specifications?.areas.map((area) => (
          <p className="chat-area" key={area.basis + area.unit}>
            {area.amount} {area.unit} · {area.basis.replaceAll('_', ' ')} area
          </p>
        ))}
        {detail && detail.features.length > 0 && (
          <p className="chat-amenities">{detail.features.slice(0, 3).join(' · ')}</p>
        )}
        {matchLabels.length > 0 && <p className="chat-match-reasons">{matchLabels.join(' · ')}</p>}
        <p className="chat-attribution">
          Listed by {property.builder.company || property.builder.name}
        </p>
        {fromHistory && (
          <p className="chat-card-note">Earlier result · availability may have changed.</p>
        )}
        {unavailable ? (
          <p role="status">
            This listing is no longer available. Search again for current options.
          </p>
        ) : (
          <div className="chat-property-actions">
            <Link href={`/property/${property.id}`} className="button button-secondary">
              View property <span aria-hidden="true">↗</span>
            </Link>
            {onCompare && (
              <Button variant="secondary" aria-pressed={selected} onClick={onCompare}>
                {selected ? 'Selected' : 'Compare'}
              </Button>
            )}
            <Button
              variant="quiet"
              aria-expanded={showDetails}
              onClick={() => setShowDetails(!showDetails)}
            >
              {showDetails ? 'Less information' : 'More information'}
            </Button>
          </div>
        )}
        {!unavailable && (
          <>
            {showDetails && (
              <div className="chat-property-secondary">
                {detail && <p>{detail.description}</p>}
                <Button
                  onClick={() => void act('visit')}
                  disabled={busy || visitRequested}
                  variant={visitRequested ? 'secondary' : 'primary'}
                >
                  {visitRequested ? '✓ Requested' : 'Request a visit'}
                </Button>
                {property.builder.phone && (
                  <Button
                    onClick={() => void act('whatsapp')}
                    disabled={busy}
                    aria-label={`Check WhatsApp contact for ${property.title}`}
                  >
                    WhatsApp
                  </Button>
                )}
              </div>
            )}
          </>
        )}
        {busy && (
          <p role="status" className="chat-card-note">
            Checking current listing…
          </p>
        )}
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        {whatsApp && (
          <a
            className="chat-whatsapp-link"
            href={whatsApp}
            target="_blank"
            rel="noopener noreferrer"
          >
            Continue to WhatsApp ↗
          </a>
        )}
      </div>
      <Dialog
        open={Boolean(visit)}
        onClose={() => setVisit(null)}
        title="Request a visit"
        description={
          visit ? `${visit.title}. A request is not a confirmed appointment.` : undefined
        }
      >
        {visit && (
          <AppointmentRequestForm
            key={visit.id}
            propertyId={visit.id}
            onSuccess={() => {
              setVisitRequested(true);
              setVisit(null);
            }}
          />
        )}
      </Dialog>
    </article>
  );
}

function ResultGroup({
  turn,
  compact,
  interactive,
  send,
}: {
  turn: ChatTurn;
  compact: boolean;
  interactive: boolean;
  send: (message: string) => void;
}) {
  const [all, setAll] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const kind = turn.presentation?.kind ?? 'search';
  const details = turn.presentation?.details ?? [];
  if (kind === 'compare' && details.length === 2)
    return (
      <div className="chat-comparison">
        <h3>Compare properties</h3>
        <p className="chat-results-summary">
          Compare recorded facts. On smaller screens, scroll the table sideways.
        </p>
        <div
          className="chat-comparison-scroll"
          tabIndex={0}
          role="region"
          aria-label="Property comparison"
        >
          <table>
            <thead>
              <tr>
                <th scope="col">Feature</th>
                {details.map((p) => (
                  <th scope="col" key={p.id}>
                    {p.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Price</th>
                {details.map((p) => (
                  <td key={p.id}>
                    {displayPrice(p) ? <Price price={displayPrice(p)!} /> : 'Price not recorded'}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Location</th>
                {details.map((p) => (
                  <td key={p.id}>
                    {p.city}, {p.country}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Beds / baths</th>
                {details.map((p) => (
                  <td key={p.id}>
                    {p.bedrooms} / {p.bathrooms}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Recorded area</th>
                {details.map((p) => (
                  <td key={p.id}>
                    {p.specifications?.areas.length
                      ? p.specifications.areas
                          .map(
                            (a) =>
                              a.amount + ' ' + a.unit + ' (' + a.basis.replaceAll('_', ' ') + ')',
                          )
                          .join(', ')
                      : 'Not recorded'}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Amenities</th>
                {details.map((p) => (
                  <td key={p.id}>{p.features.join(', ') || 'Not recorded'}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Listed by</th>
                {details.map((p) => (
                  <td key={p.id}>{p.builder.company || p.builder.name}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">Explore</th>
                {details.map((p) => (
                  <td key={p.id}>
                    <Link href={'/property/' + p.id}>View property</Link>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        {turn.presentation?.notes.map((note) => (
          <p className="chat-result-note" key={note}>
            {note}
          </p>
        ))}
      </div>
    );
  const visible = all || kind === 'details' ? turn.properties : turn.properties.slice(0, 3);
  return (
    <div className={`chat-result-group${compact ? ' chat-result-compact' : ''}`}>
      <h3 className="chat-results-heading">
        {kind === 'details' ? 'Property details' : 'Properties matching your search'}
      </h3>
      <p className="chat-results-summary">
        {kind === 'details'
          ? 'Recorded listing information'
          : 'Showing ' +
            visible.length +
            ' of ' +
            turn.properties.length +
            ' listings in this response'}
      </p>
      <div className="chat-properties" aria-label="Recommended properties">
        {visible.map((property, index) => (
          <ChatProperty
            key={property.id}
            property={property}
            index={index}
            detail={details.find((p) => p.id === property.id)}
            matchLabels={
              turn.presentation?.matches.find((match) => match.propertyId === property.id)?.labels
            }
            fromHistory={turn.fromHistory}
            expanded={kind === 'details'}
            selected={selected.includes(index + 1)}
            onCompare={
              interactive && kind === 'search'
                ? () =>
                    setSelected((prior) =>
                      prior.includes(index + 1)
                        ? prior.filter((n) => n !== index + 1)
                        : [...prior.slice(-1), index + 1],
                    )
                : undefined
            }
          />
        ))}
      </div>
      {visible.length < turn.properties.length && (
        <Button variant="secondary" onClick={() => setAll(true)}>
          Show {turn.properties.length - visible.length} more in this response
        </Button>
      )}
      {all && turn.properties.length === 8 && interactive && kind === 'search' && (
        <Button variant="secondary" onClick={() => send('Show more')}>
          Next results
        </Button>
      )}
      {selected.length === 2 && interactive && (
        <Button
          variant="primary"
          onClick={() => send('Compare property ' + selected[0] + ' and property ' + selected[1])}
        >
          Compare selected properties
        </Button>
      )}
      {turn.presentation?.notes.map((note) => (
        <p className="chat-result-note" key={note}>
          {note}
        </p>
      ))}
    </div>
  );
}

function useChatViewport() {
  useEffect(() => {
    const viewport = window.visualViewport;
    const header = document.querySelector('.site-header');
    const update = () => {
      document.documentElement.style.setProperty(
        '--chat-viewport-height',
        `${viewport?.height ?? window.innerHeight}px`,
      );
      document.documentElement.style.setProperty(
        '--chat-header-height',
        `${header?.getBoundingClientRect().height ?? 80}px`,
      );
      const top = viewport?.offsetTop ?? 0;
      document.documentElement.style.setProperty('--chat-viewport-top', `${top}px`);
      document.documentElement.style.setProperty(
        '--chat-visible-header-height',
        `${Math.max(0, Math.min(viewport?.height ?? window.innerHeight, (header?.getBoundingClientRect().bottom ?? 0) - top))}px`,
      );
    };
    const observer = new ResizeObserver(update);
    if (header) observer.observe(header);
    update();
    viewport?.addEventListener('resize', update);
    viewport?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, { passive: true });
    return () => {
      viewport?.removeEventListener('resize', update);
      viewport?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update);
      observer.disconnect();
      document.documentElement.style.removeProperty('--chat-viewport-height');
      document.documentElement.style.removeProperty('--chat-header-height');
      document.documentElement.style.removeProperty('--chat-viewport-top');
      document.documentElement.style.removeProperty('--chat-visible-header-height');
    };
  }, []);
}

export function AdvisorPanel({
  compact = false,
  active = true,
  onExpand,
}: {
  compact?: boolean;
  active?: boolean;
  onExpand?: () => void;
}) {
  const { store, state } = useChat();
  const inputId = useId(),
    countId = useId();
  const input = useRef<HTMLTextAreaElement>(null),
    scroll = useRef<HTMLDivElement>(null),
    follow = useRef(true);
  useChatViewport();
  useEffect(() => {
    if (input.current) {
      input.current.style.height = 'auto';
      input.current.style.height = `${Math.min(input.current.scrollHeight, 144)}px`;
    }
  }, [state.draft, active]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (active && scroll.current) {
        if (!state.turns.length) scroll.current.scrollTop = 0;
        else if (follow.current) {
          const latest = state.turns.at(-1);
          const turn = scroll.current.querySelector<HTMLElement>('.advisor-turn:last-child');
          if (latest?.properties.length && turn) {
            scroll.current.scrollTop +=
              turn.getBoundingClientRect().top - scroll.current.getBoundingClientRect().top - 16;
          } else scroll.current.scrollTop = scroll.current.scrollHeight;
        }
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [state.turns, state.status, active]);
  function send(event?: FormEvent) {
    event?.preventDefault();
    follow.current = true;
    void store.send();
    input.current?.focus();
  }
  const last = state.turns.at(-1);
  return (
    <section
      className={`advisor-panel${compact ? ' advisor-compact' : ''}`}
      aria-label="Property advisor"
    >
      <div className="advisor-toolbar">
        {compact ? (
          <Link className="advisor-expand" href="/chat" onClick={onExpand}>
            Open full conversation ↗
          </Link>
        ) : (
          <span>
            <span className="advisor-dot" aria-hidden="true" /> Property advisor{' '}
            <small>AI assisted</small>
          </span>
        )}
        <Button
          variant="quiet"
          onClick={() => {
            store.reset();
            input.current?.focus();
          }}
          disabled={!state.ready || !state.turns.length || state.busy}
        >
          <Plus size={15} aria-hidden="true" /> New chat
        </Button>
      </div>
      <div
        className="advisor-messages"
        ref={scroll}
        onScroll={() => {
          const el = scroll.current;
          if (el) follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
        }}
        tabIndex={0}
        aria-label="Conversation messages"
      >
        {!state.turns.length && (
          <div className="advisor-welcome">
            <span className="advisor-monogram" aria-hidden="true">
              <MessageSquare size={22} strokeWidth={1.4} />
            </span>
            <p className="eyebrow">Your search, thoughtfully guided</p>
            <h2>
              A place to call
              <br />
              your own.
            </h2>
            <p>
              Share a location, budget or property style. I’ll help you explore listings and compare
              the details.
            </p>
            <div className="advisor-quick-prompts" aria-label="Start a property search">
              {['Show available properties', 'Find apartments', 'Find villas'].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={!state.ready || state.busy}
                  onClick={() => {
                    follow.current = true;
                    void store.send(prompt);
                    input.current?.focus();
                  }}
                >
                  {prompt}
                  <ArrowUpRight size={16} aria-hidden="true" />
                </button>
              ))}
            </div>
            <p className="advisor-fact-note">
              Recommendations use recorded listing details. Confirm current prices and property
              information with the builder.
            </p>
          </div>
        )}
        {state.notice && <p className="advisor-notice">{state.notice}</p>}
        <ol className="advisor-transcript" aria-label="Conversation">
          {state.turns.map((turn) => (
            <li key={turn.id} className="advisor-turn">
              <div className="advisor-question">
                <span className="sr-only">You: </span>
                {turn.question}
              </div>
              <div className="advisor-answer">
                <p className="advisor-speaker">
                  <span aria-hidden="true">L</span> Luxora advisor
                </p>
                {turn.properties.length > 0 && (
                  <ResultGroup
                    turn={turn}
                    compact={compact}
                    interactive={turn === last && !state.busy}
                    send={(message) => {
                      follow.current = true;
                      void store.send(message);
                    }}
                  />
                )}
                {turn.text && turn.properties.length === 0 && (
                  <div className="chat-message-state">
                    {turn.presentation?.kind === 'search' && <h3>No matching properties</h3>}
                    <p className="advisor-answer-text">{turn.text}</p>
                  </div>
                )}
                {turn.outcome === 'streaming' && (
                  <p className="advisor-progress">
                    <span className="advisor-dot" aria-hidden="true" />
                    {state.status || 'Preparing your response…'}
                  </p>
                )}
                {turn.error && (
                  <div className="advisor-error" role="alert">
                    <p>{turn.error}</p>
                    {turn.text && <p>Partial response shown above.</p>}
                    {turn === last && (
                      <Button
                        onClick={() => {
                          follow.current = true;
                          void store.retry();
                          input.current?.focus();
                        }}
                        disabled={state.busy}
                      >
                        Resend message
                      </Button>
                    )}
                  </div>
                )}
                {turn === last && turn.outcome === 'complete' && turn.suggestions.length > 0 && (
                  <div className="advisor-suggestions" aria-label="Suggested follow-up questions">
                    {turn.suggestions
                      .filter((suggestion) => suggestion !== 'Show more')
                      .map((suggestion, index) => (
                        <button
                          key={`${index}-${suggestion}`}
                          type="button"
                          onClick={() => {
                            follow.current = true;
                            void store.send(suggestion);
                            input.current?.focus();
                          }}
                          disabled={state.busy}
                        >
                          {suggestion}
                        </button>
                      ))}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {state.announcement}
      </div>
      {state.criteria.length > 0 && (
        <div className="advisor-applied-filters" aria-label="Current search filters">
          <Button
            variant="quiet"
            disabled={state.busy}
            onClick={() => {
              const search = [...state.turns]
                .reverse()
                .find((turn) => turn.presentation?.kind === 'search');
              if (search) store.setDraft(search.question);
              input.current?.focus();
            }}
          >
            Edit search
          </Button>
          {state.criteria.map((criterion) => (
            <span key={criterion}>{criterion}</span>
          ))}
        </div>
      )}
      <form className="advisor-composer" onSubmit={send}>
        <label htmlFor={inputId}>Your message</label>
        <div className="advisor-input-row">
          <Textarea
            ref={input}
            id={inputId}
            rows={1}
            maxLength={500}
            value={state.draft}
            disabled={!state.ready}
            aria-describedby={countId}
            placeholder={state.ready ? 'Ask Luxora…' : 'Preparing your advisor…'}
            onChange={(event) => store.setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                if (!state.busy && state.draft.trim()) send();
              }
            }}
          />
          {state.busy ? (
            <Button onClick={() => store.stop()} variant="secondary" aria-label="Stop response">
              <Square size={16} aria-hidden="true" />
            </Button>
          ) : (
            <Button
              type="submit"
              variant="primary"
              disabled={!state.ready || !state.draft.trim()}
              aria-label="Send message"
            >
              <ArrowUp size={19} aria-hidden="true" />
            </Button>
          )}
        </div>
        <div className="advisor-composer-meta">
          <span>
            <span className="advisor-safety-full">
              AI can make mistakes. Verify listing details. Avoid sharing sensitive
              information.{' '}
            </span>
            <span className="advisor-safety-mobile">AI can make mistakes. </span>
            <Link href="/privacy">Privacy</Link>
          </span>
          <span id={countId}>{state.draft.length}/500</span>
        </div>
      </form>
    </section>
  );
}

export function FloatingAdvisor() {
  const pathname = usePathname();
  const launcher = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const { store } = useChat();
  if (pathname === '/chat' || pathname.startsWith('/chat/')) return null;
  return (
    <div className="floating-advisor">
      <Button
        ref={launcher}
        className="advisor-launcher"
        type="button"
        aria-label="Open property advisor"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <MessageSquare size={19} strokeWidth={1.5} aria-hidden="true" />
        <span>Ask Luxora</span>
      </Button>
      <Dialog
        open={open}
        onClose={() => {
          store.stop();
          setOpen(false);
        }}
        title="Luxora advisor"
        className="chat-dialog"
        initialFocus="textarea"
        restoreFocus={() => launcher.current?.focus()}
      >
        <AdvisorPanel compact active={open} onExpand={() => setOpen(false)} />
      </Dialog>
    </div>
  );
}
