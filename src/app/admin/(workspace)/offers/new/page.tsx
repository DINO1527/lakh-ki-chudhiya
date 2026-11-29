import Workspace from "@/features/admin/components/admin-offer-workspace";
export default function NewPage(
  props: Readonly<{ searchParams: Promise<Record<string, string | string[] | undefined>> }>,
) {
  return <Workspace {...props} mode="new" />;
}
