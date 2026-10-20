export function PavilionPoster() {
  return (
    <svg
      className="pavilion-poster"
      width="720"
      height="550"
      viewBox="0 0 720 550"
      role="img"
      aria-labelledby="pavilion-title pavilion-description"
    >
      <title id="pavilion-title">An architectural study</title>
      <desc id="pavilion-description">
        A static illustration of a low pavilion with a cantilever roof, charcoal walls and smoked
        glazing. Illustrative architecture, not a listed property.
      </desc>
      <defs>
        <linearGradient id="ground" x2="0" y2="1">
          <stop stopColor="#1c1f25" />
          <stop offset="1" stopColor="#0a0b0d" />
        </linearGradient>
        <linearGradient id="roof" x2="0.8" y2="1">
          <stop stopColor="#656b75" />
          <stop offset="1" stopColor="#292d34" />
        </linearGradient>
        <linearGradient id="glass" x2="1" y2="1">
          <stop stopColor="#41464c" />
          <stop offset="0.5" stopColor="#1c2329" />
          <stop offset="1" stopColor="#30302e" />
        </linearGradient>
      </defs>
      <path d="M35 413 427 262 709 396 333 544Z" fill="url(#ground)" />
      <path d="M107 372 421 253 638 350 333 480Z" fill="#24272c" stroke="#444952" />
      <path d="m128 366 204 90 284-119v-17L331 438l-203-90Z" fill="#15181d" />
      <path d="m165 245 170 73v119l-170-75Z" fill="#292d32" />
      <path d="m335 318 244-91v110L335 437Z" fill="url(#glass)" />
      <path d="m137 236 274-98 211 83-285 111Z" fill="url(#roof)" />
      <path d="m137 236 200 96 285-111v14L337 347l-200-96Z" fill="#111419" stroke="#4b5059" />
      <path
        d="m353 339 1 91m54-112v89m53-110v86m54-108v86m54-108v83"
        stroke="#717780"
        strokeWidth="3"
      />
      <path
        d="m180 266 1 92m17-84v92m17-84v92m17-84v92m17-84v92m17-84v92m17-84v92m17-84v92"
        stroke="#121519"
        strokeWidth="8"
      />
      <path d="m365 405 66-26 49 19-66 28Z" fill="#c9a66b" opacity=".25" />
      <path d="m97 441 44-17m445-28 45-18" stroke="#656b75" />
      <path d="m66 462 31-12m536-31 31-12" stroke="#2b3038" />
    </svg>
  );
}

export function StaticHero() {
  return (
    <figure className="hero-art">
      <PavilionPoster />
      <figcaption>
        <span>01 / THE PAVILION</span>
        <span>Illustrative architectural study</span>
      </figcaption>
    </figure>
  );
}
