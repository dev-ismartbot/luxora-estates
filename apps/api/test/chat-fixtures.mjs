// New rebuild acceptance fixtures, not recovered legacy transcripts.
export const conversationFixtures = [
  {
    message: 'Villas in Hyderabad under 3 crore',
    patch: { city: 'Hyderabad', propertyType: 'Villa', maxPriceInr: '30000000' },
  },
  { message: 'Only with a pool', patch: { required: ['pool'] } },
  { message: 'Preferably a gym', patch: { preferred: ['gym'] } },
  { message: 'Without a garden', patch: { excluded: ['garden'] } },
  { message: 'Exactly 3 bedrooms', patch: { minBedrooms: 3, maxBedrooms: 3 } },
  {
    message: 'Apartments in Bengaluru between 50 lakh and 1 crore',
    patch: {
      city: 'Bengaluru',
      propertyType: 'Apartment',
      minPriceInr: '5000000',
      maxPriceInr: '10000000',
    },
  },
  {
    message: 'Rent a villa in Hyderabad',
    patch: { listingType: 'rent', propertyType: 'Villa', city: 'Hyderabad' },
  },
  { message: 'Without a swimming pool or gym', patch: { excluded: ['pool', 'gym'] } },
  { message: 'Between 2 and 3 bedrooms', patch: { minBedrooms: 2, maxBedrooms: 3 } },
  { message: 'At most 3 bedrooms', patch: { maxBedrooms: 3 } },
];

export function chatBrowser(base) {
  const cookies = new Map();
  let sessionToken;
  return {
    cookies,
    get sessionToken() {
      return sessionToken;
    },
    set sessionToken(value) {
      sessionToken = value;
    },
    async send(message, options = {}) {
      const { token, signal, raw = false, ...extraBody } = options;
      const response = await fetch(`${base}/rag/recommend`, {
        method: 'POST',
        signal,
        headers: {
          Origin: 'http://localhost:3000',
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
          Cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; '),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ message, ...(sessionToken ? { sessionToken } : {}), ...extraBody }),
      });
      for (const cookie of response.headers.getSetCookie()) {
        const [key, value] = cookie.split(';')[0].split('=');
        cookies.set(key, value);
      }
      if (raw) return response;
      if (response.status !== 200) return { response, body: await response.json() };
      const wire = await response.text();
      const events = wire
        .split('\n\n')
        .filter((v) => v.startsWith('event:'))
        .map((part) => {
          const [event, data] = part.split('\n');
          return { event: event.slice(7), data: JSON.parse(data.slice(6)) };
        });
      for (const event of events)
        if (event.event === 'session') sessionToken = event.data.sessionToken;
      return {
        response,
        events,
        text: events
          .filter((v) => v.event === 'delta')
          .map((v) => v.data.text)
          .join(''),
        items: events.find((v) => v.event === 'properties')?.data.items ?? [],
      };
    },
  };
}
