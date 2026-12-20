import Link from "next/link";
import { useSearchParams } from "next/navigation";

export function EmptyState() {
  const searchParams = useSearchParams();
  return (
    <section className="my-8">
      <h2 className="text-xl">No Scales Available</h2>
      <Link
        href={{ pathname: "/", query: searchParams.toString() }}
        className="text-lg text-blue-800 underline"
      >
        Go to Scales page
      </Link>
    </section>
  );
}
