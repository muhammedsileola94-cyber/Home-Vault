export default function Loading() {
  return (
    <div role="status" className="animate-pulse space-y-5">
      <span className="sr-only">Loading</span>
      <div className="h-9 w-48 rounded-xl bg-beige" />
      <div className="h-36 rounded-[1.25rem] bg-beige" />
      <div className="h-72 rounded-[1.25rem] bg-beige" />
    </div>
  );
}
