import Workspace from "@/features/admin/components/admin-collection-workspace";
export default async function EditPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
  const { id } = await params;
  return <Workspace mode="edit" recordId={id} searchParams={searchParams} />;
}
