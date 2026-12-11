import { Skeleton, SkeletonCard } from "@/components/dashboard/skeleton";

// Shown inside the dashboard shell while a page's code and data load, so
// navigation gives instant feedback on slow connections.
export default function DashboardLoading() {
  return (
    <div className="space-y-4 p-4 sm:p-6" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-7 w-48" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}
