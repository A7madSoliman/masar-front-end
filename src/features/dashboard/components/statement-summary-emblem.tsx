/**
 * Locale-neutral circular MASAR summary emblem drawn in code for the expenses
 * hero card. Purely decorative beside the statement KPI and disclosure.
 */
export function StatementSummaryEmblem({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 240 240"
      fill="none"
      aria-hidden="true"
      focusable="false"
      data-statement-emblem
      className={className}
    >
      <circle
        cx="120"
        cy="120"
        r="116"
        fill="#0E0E0E"
        stroke="#DBB882"
        strokeOpacity="0.55"
        strokeWidth="2"
      />
      <circle
        cx="120"
        cy="120"
        r="102"
        stroke="#C39754"
        strokeOpacity="0.55"
        strokeWidth="1.5"
      />
      <circle
        cx="120"
        cy="120"
        r="88"
        fill="#13100D"
        stroke="#DBB882"
        strokeOpacity="0.3"
      />
      <path
        d="M34 120a86 86 0 0 1 172 0"
        stroke="#F6E1B9"
        strokeOpacity="0.24"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M120 16v18M120 206v18M16 120h18M206 120h18"
        stroke="#DBB882"
        strokeOpacity="0.45"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="120" cy="38" r="2.5" fill="#F6E1B9" fillOpacity="0.7" />
      <circle cx="202" cy="120" r="2.5" fill="#DBB882" fillOpacity="0.55" />
      <g transform="translate(56 56) scale(2)">
        <path
          d="M16 46V19.5C16 18.6716 16.6716 18 17.5 18H21.2C21.8256 18 22.391 18.3709 22.6396 18.9449L32 40.58L41.3604 18.9449C41.609 18.3709 42.1744 18 42.8 18H46.5C47.3284 18 48 18.6716 48 19.5V46H43V26.2L34.25 45.6C33.99 46.17 33.42 46.5 32.8 46.5H31.2C30.58 46.5 30.01 46.17 29.75 45.6L21 26.2V46H16Z"
          fill="#DBB882"
        />
      </g>
    </svg>
  );
}
