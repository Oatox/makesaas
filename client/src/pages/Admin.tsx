import { useLocation, useRoute } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { AdminAccessDenied } from "@/components/admin/AdminAccessDenied";
import { AdminDashboardPage } from "@/components/admin/dashboard/AdminDashboardPage";
import { AdminUsersPage } from "@/components/admin/users/AdminUsersPage";
import { AdminUserDetailsPage } from "@/components/admin/users/AdminUserDetailsPage";
import { AdminPipelinePage } from "@/components/admin/pipeline/AdminPipelinePage";
import { AdminOnboardingPage } from "@/components/admin/onboarding/AdminOnboardingPage";
import { MarketingToolList } from "@/components/marketing/MarketingToolList";
import { MarketingToolPage } from "@/components/marketing/MarketingToolPage";

export default function AdminPage() {
  const { isAdmin } = useAuth();
  const [, setLocation] = useLocation();
  const [location] = useLocation();
  const isUsersPage = location === "/admin/users";
  const isPipelinePage = location === "/admin/pipeline";
  const isMarketingPage = location === "/admin/marketing";
  const [isMarketingToolPage, toolParams] = useRoute<{ toolId: string }>("/admin/marketing/:toolId");
  const [isUserDetailsPage, params] = useRoute<{ id: string }>("/admin/users/:id");
  const [isPipelineDetailsPage, pipelineParams] = useRoute<{ slug: string }>("/admin/pipeline/:slug");

  if (!isAdmin) {
    return <AdminAccessDenied setLocation={setLocation} />;
  }

  if (isUsersPage) {
    return <AdminUsersPage />;
  }

  if (location === "/admin/onboarding") {
    return <AdminOnboardingPage />;
  }

  if (isPipelinePage) {
    return <AdminPipelinePage />;
  }

  if (isPipelineDetailsPage && pipelineParams?.slug) {
    return <AdminPipelinePage slug={pipelineParams.slug} />;
  }

  if (isMarketingPage) {
    return <MarketingToolList basePath="/admin/marketing" />;
  }

  if (isMarketingToolPage && toolParams?.toolId) {
    return <MarketingToolPage toolId={toolParams.toolId} basePath="/admin/marketing" />;
  }

  if (isUserDetailsPage && params?.id) {
    return <AdminUserDetailsPage userId={params.id} />;
  }

  return <AdminDashboardPage />;
}
