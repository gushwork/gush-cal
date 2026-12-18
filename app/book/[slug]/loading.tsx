import { PageContainer } from "@/components/layout/page-container";
import { PublicBookingSkeleton } from "@/components/layout/route-skeletons";

export default function PublicBookLoading() {
  return (
    <PageContainer variant="booking">
      <PublicBookingSkeleton />
    </PageContainer>
  );
}
