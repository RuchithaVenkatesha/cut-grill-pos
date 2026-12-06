export default function BusinessIcon({ type }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {type === "restaurant" ? (
        <path d="M5 3v6m3-6v6M3 3v4a4 4 0 0 0 8 0V3M7 11v10M19 21V3c-4 2-5 6-5 10h5" />
      ) : (
        <path d="M4 9v12h16V9M3 9l2-6h14l2 6M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M9 21v-7h6v7" />
      )}
    </svg>
  );
}
