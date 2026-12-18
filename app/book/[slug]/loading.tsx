import { PageContainer } from "@/components/layout/page-container";
import { WeekBookingSkeleton } from "@/components/layout/route-skeletons";

export default function PublicBookLoading() {
  return (
    <PageContainer variant="booking">
      <WeekBookingSkeleton />
    </PageContainer>
  );
}
