'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { PropertyCard, PropertyDetail } from '@luxora/contracts';
import { useChat } from './chat-provider';
import { Button, Dialog } from './ui';
import { FavoriteButton } from './favorites';
import { Price } from './currency';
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
}: {
  property: PropertyCard;
  index: number;
  fromHistory?: boolean;
}) {
  const [unavailable, setUnavailable] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [visit, setVisit] = useState<PropertyDetail | null>(null),
    [whatsApp, setWhatsApp] = useState<string | null>(null);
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
      {image && <img src={image} alt="" className="chat-property-image" loading="lazy" />}
      <div className="chat-property-body">
        <div className="chat-property-heading">
          <span className="eyebrow">
            {String(index + 1).padStart(2, '0')} / {property.propertyType}
          </span>
          {!unavailable && <FavoriteButton propertyId={property.id} />}
        </div>
        <h3>
          <Link href={`/property/${property.id}`}>{property.title}</Link>
        </h3>
        <p className="muted">
          {property.city}, {property.country} · {property.bedrooms} beds · {property.bathrooms}{' '}
          baths
        </p>
        <p className="chat-property-price">
          {price ? <Price price={price} /> : 'Price unavailable'}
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
              Details <span aria-hidden="true">↗</span>
            </Link>
            <Button onClick={() => void act('visit')} aria-disabled={busy}>
              Request a visit
            </Button>
            {property.builder.phone && (
              <Button
                onClick={() => void act('whatsapp')}
                aria-disabled={busy}
                aria-label={`Check WhatsApp contact for ${property.title}`}
              >
                WhatsApp
              </Button>
            )}
          </div>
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
        {visit && <AppointmentRequestForm key={visit.id} propertyId={visit.id} />}
      </Dialog>
    </article>
  );
}

function useChatViewport() {
  useEffect(() => {
    const viewport = window.visualViewport;
    const update = () =>
      document.documentElement.style.setProperty(
        '--chat-viewport-height',
        `${viewport?.height ?? window.innerHeight}px`,
      );
    update();
    viewport?.addEventListener('resize', update);
    window.addEventListener('resize', update);
    return () => {
      viewport?.removeEventListener('resize', update);
      window.removeEventListener('resize', update);
      document.documentElement.style.removeProperty('--chat-viewport-height');
    };
  }, []);
}

export function AdvisorPanel({
  compact = false,
  active = true,
}: {
  compact?: boolean;
  active?: boolean;
}) {
  const { store, state } = useChat();
  const inputId = useId(),
    countId = useId();
  const input = useRef<HTMLTextAreaElement>(null),
    scroll = useRef<HTMLDivElement>(null),
    follow = useRef(true);
  useChatViewport();
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (active && scroll.current) {
        if (!state.turns.length) scroll.current.scrollTop = 0;
        else if (follow.current) scroll.current.scrollTop = scroll.current.scrollHeight;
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
        <span>
          <span className="advisor-dot" aria-hidden="true" /> Your property search
        </span>
        <Button
          variant="quiet"
          onClick={() => {
            store.reset();
            input.current?.focus();
          }}
          disabled={!state.ready}
        >
          New conversation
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
              L
            </span>
            <p className="eyebrow">A more considered search</p>
            <h2>
              Find a place
              <br />
              that feels like you.
            </h2>
            <p>
              Tell me your city, budget and the space you have in mind. We’ll explore the available
              homes together.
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
                  <span aria-hidden="true">↗</span>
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
                  <div className="chat-properties" aria-label="Recommended properties">
                    {turn.properties.map((property, index) => (
                      <ChatProperty
                        property={property}
                        index={index}
                        key={property.id}
                        fromHistory={turn.fromHistory}
                      />
                    ))}
                  </div>
                )}
                {turn.text && <p className="advisor-answer-text">{turn.text}</p>}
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
                    {turn.suggestions.map((suggestion, index) => (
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
      <form className="advisor-composer" onSubmit={send}>
        <label htmlFor={inputId}>Your message</label>
        <div className="advisor-input-row">
          <textarea
            ref={input}
            id={inputId}
            rows={2}
            maxLength={500}
            value={state.draft}
            disabled={!state.ready}
            aria-describedby={countId}
            placeholder={
              state.ready ? 'A villa in Hyderabad under ₹3 crore…' : 'Preparing your advisor…'
            }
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
              Stop
            </Button>
          ) : (
            <Button
              type="submit"
              variant="primary"
              disabled={!state.ready || !state.draft.trim()}
              aria-label="Send message"
            >
              Send <span aria-hidden="true">↗</span>
            </Button>
          )}
        </div>
        <div className="advisor-composer-meta">
          <span>Enter to send · Shift + Enter for a new line</span>
          <span id={countId}>{state.draft.length}/500</span>
        </div>
      </form>
    </section>
  );
}

export function FloatingAdvisor() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { store } = useChat();
  const launcher = useRef<HTMLButtonElement>(null);
  if (pathname === '/chat' || pathname.startsWith('/chat/')) return null;
  return (
    <div className="floating-advisor">
      <button
        ref={launcher}
        className="advisor-launcher"
        type="button"
        aria-label="Open property advisor"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <span aria-hidden="true">✧</span>
        <span>Ask Luxora</span>
      </button>
      <Dialog
        open={open}
        onClose={() => {
          store.stop();
          setOpen(false);
        }}
        title="Luxora advisor"
        className="chat-dialog"
        initialFocus="textarea"
      >
        <Link className="advisor-expand" href="/chat" onClick={() => setOpen(false)}>
          Open full conversation ↗
        </Link>
        <AdvisorPanel compact active={open} />
      </Dialog>
    </div>
  );
}
