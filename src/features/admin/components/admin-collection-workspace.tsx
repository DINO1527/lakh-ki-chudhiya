import { AdminPersistedForm } from "@/features/admin/components/admin-persisted-form";
import { AdminMediaCleanupNotice } from "./admin-media-cleanup-notice";
import { adminListHref } from "@/features/admin/domain/admin-workspace-location";
import { AdminReturnFields } from "./admin-return-fields";
import { notFound } from "next/navigation";
import {
  AdminSectionTabs,
  AdminFormNavigation,
  AdminCreationSteps,
} from "@/features/admin/components/admin-section-tabs";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Pencil,
  Plus,
  Eye,
  FileText,
  Image as ImageIcon,
  Link2,
  ListOrdered,
  Tag,
  Trash2,
} from "lucide-react";
import {
  AdminNotice,
  AdminPageHeader,
  AdminSectionHeading,
  StatusBadge,
} from "@/features/admin/components/admin-ui";
import { AdminSubmitButton } from "@/features/admin/components/admin-submit-button";
import { AdminStatusSwitch } from "@/features/admin/components/admin-status-switch";
import { ImageUploadPreview } from "@/features/admin/components/image-upload-preview";
import { ConfirmButton } from "@/features/admin/components/confirm-button";
import { AdminPagination } from "@/features/admin/components/admin-pagination";
import { AdminSearchForm } from "@/features/admin/components/admin-search-form";
import { AdminFieldLabel } from "@/features/admin/components/admin-field-label";
import {
  deleteCollection,
  deleteCollectionImage,
  moveCollectionImageOrder,
  moveCollectionOrder,
  saveCollection,
  toggleCollectionPublication,
  updateCollectionImage,
  uploadCollectionImage,
} from "@/features/admin/server/collection-actions";
import { requireStaff } from "@/features/admin/server/access";
import { logAdminQueryFailure } from "@/features/admin/server/action-logger";

const PAGE_SIZE = 12;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function AdminCollectionsPage({
  searchParams,
  recordId,
  mode = "list",
}: Readonly<{
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  recordId?: string;
  mode?: "list" | "new" | "edit";
}>) {
  const [params, { supabase }] = await Promise.all([searchParams, requireStaff()]);
  const rawCreatedId = Array.isArray(params.created) ? params.created[0] : params.created;
  const createdId =
    typeof rawCreatedId === "string" && UUID_PATTERN.test(rawCreatedId) ? rawCreatedId : null;
  const rawOpenId = Array.isArray(params.open) ? params.open[0] : params.open;
  const openCollectionId =
    recordId ??
    (typeof rawOpenId === "string" && UUID_PATTERN.test(rawOpenId) ? rawOpenId : createdId);
  const rawPage = Array.isArray(params.page) ? params.page[0] : params.page;
  const pageNumber = rawPage && /^[0-9]{1,5}$/.test(rawPage) ? Math.max(1, Number(rawPage)) : 1;
  const rawSearch = Array.isArray(params.q) ? params.q[0] : params.q;
  const search = (rawSearch ?? "")
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .slice(0, 64)
    .trim();
  let collectionQuery = supabase
    .from("collections")
    .select("id, slug, name, description, status, sort_order", { count: "exact" })
    .order("sort_order")
    .order("name")
    .order("id");
  if (search) collectionQuery = collectionQuery.or(`name.ilike.%${search}%,slug.ilike.%${search}%`);
  collectionQuery = collectionQuery.range((pageNumber - 1) * PAGE_SIZE, pageNumber * PAGE_SIZE - 1);
  const [collectionsResult, linksResult, selectedCollectionResult] = await Promise.all([
    mode === "list" ? collectionQuery : Promise.resolve({ data: [], count: 0, error: null }),
    supabase.from("product_collections").select("collection_id"),
    openCollectionId
      ? supabase
          .from("collections")
          .select("id, slug, name, description, status, sort_order")
          .eq("id", openCollectionId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  const counts = new Map<string, number>();
  for (const link of linksResult.data ?? [])
    counts.set(link.collection_id, (counts.get(link.collection_id) ?? 0) + 1);
  const pageCollections = collectionsResult.data ?? [];
  if (recordId && !UUID_PATTERN.test(recordId)) notFound();
  if (recordId && !selectedCollectionResult.data && !selectedCollectionResult.error) notFound();
  const collections = recordId
    ? selectedCollectionResult.data
      ? [selectedCollectionResult.data]
      : []
    : pageCollections;
  const mediaResult = collections.length
    ? await supabase
        .from("collection_media")
        .select("id, collection_id, storage_path, alt_text, status, sort_order")
        .in(
          "collection_id",
          collections.map((collection) => collection.id),
        )
        .order("collection_id")
        .order("sort_order")
        .order("id")
        .limit(1_000)
    : { data: [], error: null };
  const mediaRows = mediaResult.data ?? [];
  const signedMedia = mediaRows.length
    ? await supabase.storage.from("product-media").createSignedUrls(
        mediaRows.map((item) => item.storage_path),
        300,
      )
    : { data: [], error: null };
  if (collectionsResult.error) {
    logAdminQueryFailure("loadCollections", "collections", collectionsResult.error.code);
  }
  if (selectedCollectionResult.error) {
    logAdminQueryFailure(
      "loadSelectedCollection",
      "collections",
      selectedCollectionResult.error.code,
    );
  }
  if (linksResult.error)
    logAdminQueryFailure("loadCollectionLinks", "product_collections", linksResult.error.code);
  if (mediaResult.error)
    logAdminQueryFailure("loadCollectionMedia", "collection_media", mediaResult.error.code);
  if (signedMedia.error)
    logAdminQueryFailure("signCollectionMedia", "product-media", signedMedia.error.name);
  const signedUrlById = new Map(
    mediaRows.map((item, index) => [item.id, signedMedia.data?.[index]?.signedUrl ?? null]),
  );
  const imagesByCollectionId = new Map<string, typeof mediaRows>();
  for (const image of mediaRows) {
    const current = imagesByCollectionId.get(image.collection_id) ?? [];
    current.push(image);
    imagesByCollectionId.set(image.collection_id, current);
  }
  const coverByCollection = new Map(
    [...imagesByCollectionId.entries()].flatMap(([collectionId, images]) => {
      const cover = images.find((image) => image.status !== "archived");
      return cover
        ? [
            [
              collectionId,
              { altText: cover.alt_text, url: signedUrlById.get(cover.id) ?? null },
            ] as const,
          ]
        : [];
    }),
  );
  const pageCount = Math.ceil((collectionsResult.count ?? 0) / PAGE_SIZE);

  return (
    <>
      <AdminMediaCleanupNotice workspace="collections" />
      <AdminPageHeader
        eyebrow="Catalogue"
        title={
          mode === "new"
            ? "Create collection"
            : recordId
              ? (selectedCollectionResult.data?.name ?? "Edit collection")
              : "Collections"
        }
        action={
          <Link
            className="admin-button admin-button--primary"
            href={
              mode === "list"
                ? "/admin/collections/new"
                : adminListHref("collections", search, pageNumber)
            }
          >
            {mode === "list" ? (
              <Plus aria-hidden="true" size={16} />
            ) : (
              <ArrowLeft aria-hidden="true" size={16} />
            )}
            {mode === "list" ? "Create collection" : "Back to collections"}
          </Link>
        }
      />
      {params.changed === "published" ? (
        <AdminNotice tone="success">
          Collection published and visible in the storefront.
        </AdminNotice>
      ) : null}
      {params.changed === "draft" ? (
        <AdminNotice tone="success">
          Collection moved to drafts and hidden from shoppers.
        </AdminNotice>
      ) : null}
      {createdId ? (
        <AdminNotice tone="success">
          Draft created. Add photos, then use Publish & manage when ready.
        </AdminNotice>
      ) : null}
      {params.deleted ? (
        <AdminNotice tone="success">Collection and its private images were deleted.</AdminNotice>
      ) : null}
      {params.saved && !createdId && !params.image && !params.order ? (
        <AdminNotice tone="success">Collection changes saved.</AdminNotice>
      ) : null}
      {params.error ? (
        <AdminNotice tone="error">
          {params.error === "permission"
            ? "Your staff access does not allow this change. Ask the store owner to check your role."
            : params.error === "duplicate"
              ? "That collection URL slug is already in use. Choose a different slug, then press Next again."
              : params.error === "collection_in_use"
                ? "This collection is used by one or more offers. Retarget or delete those offers before deleting the collection."
                : params.error === "database_update"
                  ? "The database is missing an admin workflow update. Apply the current admin migrations, then retry."
                  : params.error === "storage_cleanup"
                    ? "The collection was deleted, but one or more private image files could not be removed. Ask an owner to review storage cleanup."
                    : params.error === "delete"
                      ? "The collection could not be deleted. Refresh the list and try again."
                      : params.error === "missing_record"
                        ? "This collection is no longer available. Refresh the list."
                        : params.error === "image_required"
                          ? "Add at least one image before publishing this collection."
                          : params.error === "last_image"
                            ? "Keep one published image on a published collection. Move the collection to draft or archive first to remove the last image."
                            : params.error === "image_limit"
                              ? "A collection can have up to 20 active images. Delete an active image before adding another."
                              : params.error === "order"
                                ? "Display order could not be updated. Refresh the list and try again."
                                : params.error === "storage_upload"
                                  ? "The image could not be uploaded to private storage. Check that the file is under 5 MiB and try again."
                                  : params.error === "image"
                                    ? "Image could not be saved. Check the image type, size and required alternative text."
                                    : "Collection changes were not saved. Check the form values and retry. If the error continues, ask an owner to review database access."}
        </AdminNotice>
      ) : null}
      {params.image === "uploaded" ? (
        <AdminNotice tone="success">
          Image added as a private draft. Publishing the collection makes its draft images public.
        </AdminNotice>
      ) : null}
      {params.image === "deleted" ? (
        <AdminNotice tone="success">Collection image permanently deleted.</AdminNotice>
      ) : null}
      {params.image === "updated" ? (
        <AdminNotice tone="success">Collection image details saved.</AdminNotice>
      ) : null}
      {params.order === "updated" ? (
        <AdminNotice tone="success">
          Display order updated. Positions were renumbered automatically.
        </AdminNotice>
      ) : params.order === "first" || params.order === "last" ? (
        <AdminNotice tone="success">This item is already at that end of its list.</AdminNotice>
      ) : null}
      {collectionsResult.error ||
      selectedCollectionResult.error ||
      linksResult.error ||
      mediaResult.error ||
      signedMedia.error ? (
        <AdminNotice tone="error">Collection data could not be loaded.</AdminNotice>
      ) : null}

      {mode === "new" ? (
        <>
          <section
            aria-labelledby="new-collection-heading"
            className="admin-panel"
            id="new-collection"
          >
            <AdminSectionHeading
              eyebrow="New draft"
              id="new-collection-heading"
              title="Create a collection"
            />
            <p className="admin-muted">
              Start with a name. Its position is assigned automatically and can be changed later.
            </p>
            <AdminPersistedForm action={saveCollection} className="admin-form">
              <AdminReturnFields
                query={search}
                page={pageNumber}
                view={recordId ? "edit" : "list"}
                section="collection-details"
              />
              <input name="collection_id" type="hidden" value="" />
              <AdminCreationSteps labels={["Details", "Photos", "Publish & manage"]} />
              <div className="admin-form">
                <label className="admin-field">
                  <AdminFieldLabel icon={Tag}>Collection name</AdminFieldLabel>
                  <input maxLength={120} minLength={1} name="name" required />
                </label>
              </div>
              <div>
                <div className="admin-form-details__content">
                  <label className="admin-field">
                    <AdminFieldLabel icon={Link2}>
                      URL slug <small>Leave blank to derive it from the name.</small>
                    </AdminFieldLabel>
                    <input maxLength={100} name="slug" />
                  </label>
                  <label className="admin-field">
                    <AdminFieldLabel icon={FileText}>Description</AdminFieldLabel>
                    <textarea maxLength={2_000} name="description" rows={3} />
                  </label>
                </div>
              </div>

              <AdminFormNavigation
                nextSection="collection-photos"
                previousHref="/admin/collections"
              />
            </AdminPersistedForm>
          </section>
        </>
      ) : null}
      {mode !== "new" ? (
        <>
          <section
            aria-labelledby="existing-collections-heading"
            className="admin-panel"
            id="existing-collections"
          >
            <AdminSectionHeading
              eyebrow={recordId ? "Edit collection" : "Catalogue"}
              id="existing-collections-heading"
              title={recordId ? "Manage collection" : "Existing collections"}
            />
            {!recordId ? (
              <AdminSearchForm
                action="/admin/collections"
                label="Search collections"
                placeholder="Name or URL slug"
                query={search}
              />
            ) : null}
            {collectionsResult.error ? null : collections.length ? (
              <div className="admin-collection-list">
                {collections.map((collection) => {
                  const collectionImages = imagesByCollectionId.get(collection.id) ?? [];
                  const activeImages = collectionImages.filter(
                    (image) => image.status !== "archived",
                  );
                  const pageIndex = pageCollections.findIndex((item) => item.id === collection.id);
                  const canMoveUp = !search && (pageIndex < 0 || pageNumber > 1 || pageIndex > 0);
                  const canMoveDown =
                    !search &&
                    (pageIndex < 0 ||
                      pageIndex < pageCollections.length - 1 ||
                      pageNumber < pageCount);
                  const deleteControl = (
                    <form
                      id={`delete-entire-collection-${collection.id}`}
                      action={deleteCollection}
                    >
                      <AdminReturnFields
                        query={search}
                        page={pageNumber}
                        view={recordId ? "edit" : "list"}
                        section="collection-publish"
                      />
                      <input name="collection_id" type="hidden" value={collection.id} />

                      <ConfirmButton
                        formId={`delete-entire-collection-${collection.id}`}
                        className="admin-button admin-button--danger"
                        formAction={deleteCollection}
                        message={`Permanently delete “${collection.name}”, all of its photos, and product links? Offers using this collection must be retargeted or deleted first.`}
                        submitLabel="Delete entire collection"
                        triggerAriaLabel={`Delete entire collection: ${collection.name}`}
                        triggerTitle="Delete collection permanently"
                      >
                        <Trash2 aria-hidden="true" size={16} />
                        Delete entire collection
                      </ConfirmButton>
                    </form>
                  );
                  const managementControls = (
                    <>
                      <div className="admin-collection__order">
                        <div>
                          <p className="admin-eyebrow">Collection position</p>
                          <p className="admin-muted">
                            New collections go to the end automatically.
                          </p>
                        </div>
                        {search ? (
                          <p className="admin-muted">Clear search to change collection order.</p>
                        ) : (
                          <div className="admin-collection__order-buttons">
                            {(["up", "down"] as const).map((direction) => (
                              <form action={moveCollectionOrder} key={direction}>
                                <AdminReturnFields
                                  query={search}
                                  page={pageNumber}
                                  view={recordId ? "edit" : "list"}
                                  section="collection-publish"
                                />
                                <input name="collection_id" type="hidden" value={collection.id} />
                                <input name="direction" type="hidden" value={direction} />

                                <AdminSubmitButton
                                  icon="move"
                                  className="admin-button admin-button--quiet admin-button--compact"
                                  disabled={direction === "up" ? !canMoveUp : !canMoveDown}
                                >
                                  Move {direction}
                                </AdminSubmitButton>
                              </form>
                            ))}
                          </div>
                        )}
                      </div>
                      {collection.status !== "archived" ? (
                        <AdminStatusSwitch
                          action={toggleCollectionPublication}
                          checked={collection.status === "published"}
                          disabled={collection.status === "draft" && !activeImages.length}
                          disabledHint={
                            collection.status === "draft" && !activeImages.length
                              ? "Add an image before publishing."
                              : undefined
                          }
                          fields={{
                            collection_id: collection.id,
                            next_status: collection.status === "published" ? "draft" : "published",
                            return_q: search,
                            return_page: String(pageNumber),
                            return_view: recordId ? "edit" : "list",
                            return_section: "collection-publish",
                          }}
                          label={
                            (collection.status === "published" ? "Move " : "Publish ") +
                            collection.name
                          }
                          message={
                            collection.status === "published"
                              ? "Move " +
                                collection.name +
                                " back to drafts? It will no longer appear in the storefront."
                              : "Publish " +
                                collection.name +
                                "? Its active images will be visible in the storefront."
                          }
                          offLabel="Draft"
                          onLabel="Published"
                          submitLabel={
                            collection.status === "published"
                              ? "Move to drafts"
                              : "Publish collection"
                          }
                        />
                      ) : null}
                      {!recordId ? deleteControl : null}
                    </>
                  );
                  return (
                    <article
                      className="admin-collection"
                      id={`collection-${collection.id}`}
                      key={collection.id}
                    >
                      <div className="admin-record-summary">
                        <div className="admin-collection__summary">
                          {coverByCollection.get(collection.id)?.url ? (
                            <Image
                              alt={coverByCollection.get(collection.id)?.altText ?? ""}
                              className="admin-collection__cover"
                              height={96}
                              src={coverByCollection.get(collection.id)?.url ?? ""}
                              unoptimized
                              width={144}
                            />
                          ) : (
                            <div
                              aria-label="No collection image uploaded"
                              className="admin-collection__cover admin-collection__cover--empty"
                              role="img"
                            >
                              No cover image
                            </div>
                          )}
                          <span>
                            <strong>{collection.name}</strong>
                            <StatusBadge>{collection.status}</StatusBadge>
                            <span className="admin-muted">
                              {counts.get(collection.id) ?? 0} products assigned
                            </span>
                          </span>
                        </div>
                        {recordId ? deleteControl : null}
                      </div>
                      {!recordId ? (
                        <div className="admin-record-actions">
                          <Link
                            className="admin-button admin-button--secondary"
                            href={`/admin/collections/${collection.id}?${new URLSearchParams({ q: search, page: String(pageNumber) })}`}
                          >
                            <Pencil aria-hidden="true" size={16} />
                            Edit collection
                          </Link>
                          {managementControls}
                        </div>
                      ) : (
                        <AdminSectionTabs
                          label="Collection"
                          managedSections={["collection-details"]}
                          completeHref={adminListHref("collections", search, pageNumber)}
                          key={String(params.section ?? "collection-details")}
                          initialActiveId={
                            typeof params.section === "string" ? params.section : undefined
                          }
                          sections={[
                            { id: "collection-details", label: "Details" },
                            { id: "collection-photos", label: "Photos" },
                            { id: "collection-publish", label: "Publish & manage" },
                          ]}
                        >
                          <section className="admin-panel">
                            <AdminPersistedForm action={saveCollection} className="admin-form">
                              <AdminReturnFields
                                query={search}
                                page={pageNumber}
                                view={recordId ? "edit" : "list"}
                                section="collection-details"
                              />
                              <input name="collection_id" type="hidden" value={collection.id} />

                              <p className="admin-eyebrow">Collection details</p>
                              <div className="admin-form__row">
                                <label className="admin-field">
                                  <AdminFieldLabel icon={Tag}>Name</AdminFieldLabel>
                                  <input
                                    defaultValue={collection.name}
                                    maxLength={120}
                                    minLength={1}
                                    name="name"
                                    required
                                  />
                                </label>
                                <label className="admin-field">
                                  <AdminFieldLabel icon={Link2}>Slug</AdminFieldLabel>
                                  <input
                                    defaultValue={collection.slug}
                                    maxLength={100}
                                    minLength={1}
                                    name="slug"
                                    required
                                  />
                                </label>
                              </div>
                              <label className="admin-field">
                                <AdminFieldLabel icon={FileText}>Description</AdminFieldLabel>
                                <textarea
                                  defaultValue={collection.description}
                                  maxLength={2_000}
                                  name="description"
                                  rows={3}
                                />
                              </label>
                              <label className="admin-field">
                                <AdminFieldLabel icon={Eye}>Visibility</AdminFieldLabel>
                                <select defaultValue={collection.status} name="status">
                                  <option value="draft">Draft</option>
                                  <option value="published">Published</option>
                                  <option value="archived">Archived</option>
                                </select>
                                <small>
                                  Publishing requires an active image. Archiving hides the
                                  collection from shoppers.
                                </small>
                              </label>
                              <AdminFormNavigation />
                            </AdminPersistedForm>
                          </section>
                          <section className="admin-panel">
                            <form
                              action={uploadCollectionImage}
                              className="admin-form"
                              data-step-navigation
                            >
                              <AdminReturnFields
                                query={search}
                                page={pageNumber}
                                view={recordId ? "edit" : "list"}
                                section="collection-photos"
                              />
                              <input name="collection_id" type="hidden" value={collection.id} />

                              <p className="admin-eyebrow">Add collection photos</p>
                              <ImageUploadPreview />
                              <label className="admin-field">
                                <AdminFieldLabel icon={ImageIcon}>Alternative text</AdminFieldLabel>
                                <input maxLength={250} minLength={1} name="alt_text" required />
                                <small>
                                  Describe the photo for shoppers using assistive technology.
                                </small>
                              </label>
                              <AdminSubmitButton
                                icon="upload"
                                name="next_section"
                                value="collection-photos"
                                pendingLabel="Uploading…"
                              >
                                Add photo
                              </AdminSubmitButton>
                            </form>
                            <div className="admin-collection__images">
                              <h3>Collection images</h3>
                              <p className="admin-muted">
                                Add a cover or several collection photos (up to 20). JPEG, PNG, WebP
                                or AVIF, up to 5 MiB each.
                              </p>
                              {collectionImages.length ? (
                                <ul className="admin-media-grid">
                                  {collectionImages.map((item) => {
                                    const activeIndex = activeImages.findIndex(
                                      (image) => image.id === item.id,
                                    );
                                    const isLastPublishedImage =
                                      collection.status === "published" &&
                                      item.status === "published" &&
                                      activeImages.filter((image) => image.status === "published")
                                        .length <= 1;
                                    return (
                                      <li className="admin-media-card" key={item.id}>
                                        {signedUrlById.get(item.id) ? (
                                          <Image
                                            alt={item.alt_text}
                                            height={300}
                                            src={signedUrlById.get(item.id) ?? ""}
                                            unoptimized
                                            width={240}
                                          />
                                        ) : (
                                          <div className="admin-media-card__missing">
                                            Private image unavailable
                                          </div>
                                        )}
                                        <form action={updateCollectionImage} className="admin-form">
                                          <AdminReturnFields
                                            query={search}
                                            page={pageNumber}
                                            view={recordId ? "edit" : "list"}
                                            section="collection-photos"
                                          />
                                          <input
                                            name="collection_id"
                                            type="hidden"
                                            value={collection.id}
                                          />
                                          <input name="media_id" type="hidden" value={item.id} />

                                          <label className="admin-field">
                                            <AdminFieldLabel icon={ImageIcon}>
                                              Alternative text
                                            </AdminFieldLabel>
                                            <input
                                              defaultValue={item.alt_text}
                                              maxLength={250}
                                              minLength={1}
                                              name="alt_text"
                                              required
                                            />
                                          </label>
                                          <AdminSubmitButton>Save photo details</AdminSubmitButton>
                                        </form>
                                        <StatusBadge>{item.status}</StatusBadge>
                                        {item.status !== "archived" ? (
                                          <>
                                            <p className="admin-muted">
                                              Photo {activeIndex + 1} of {activeImages.length}
                                            </p>
                                            <div className="admin-media-card__order">
                                              {(["up", "down"] as const).map((direction) => (
                                                <form
                                                  action={moveCollectionImageOrder}
                                                  key={direction}
                                                >
                                                  <AdminReturnFields
                                                    query={search}
                                                    page={pageNumber}
                                                    view={recordId ? "edit" : "list"}
                                                    section="collection-photos"
                                                  />
                                                  <input
                                                    name="collection_id"
                                                    type="hidden"
                                                    value={collection.id}
                                                  />
                                                  <input
                                                    name="media_id"
                                                    type="hidden"
                                                    value={item.id}
                                                  />
                                                  <input
                                                    name="direction"
                                                    type="hidden"
                                                    value={direction}
                                                  />

                                                  <AdminSubmitButton
                                                    icon="move"
                                                    className="admin-button admin-button--quiet admin-button--compact"
                                                    disabled={
                                                      direction === "up"
                                                        ? activeIndex === 0
                                                        : activeIndex === activeImages.length - 1
                                                    }
                                                  >
                                                    {direction === "up"
                                                      ? "Move earlier"
                                                      : "Move later"}
                                                  </AdminSubmitButton>
                                                </form>
                                              ))}
                                            </div>
                                          </>
                                        ) : null}
                                        <form action={deleteCollectionImage}>
                                          <AdminReturnFields
                                            query={search}
                                            page={pageNumber}
                                            view={recordId ? "edit" : "list"}
                                            section="collection-photos"
                                          />
                                          <input
                                            name="collection_id"
                                            type="hidden"
                                            value={collection.id}
                                          />
                                          <input name="media_id" type="hidden" value={item.id} />

                                          <ConfirmButton
                                            className="admin-button admin-button--quiet"
                                            formAction={deleteCollectionImage}
                                            message={`Permanently delete “${item.alt_text}”? This removes the image and its stored file.`}
                                            submitLabel="Delete image"
                                            triggerAriaLabel={`Delete photo from ${collection.name}`}
                                            triggerDisabled={isLastPublishedImage}
                                            triggerTitle={
                                              isLastPublishedImage
                                                ? "Publish another photo or move the collection to draft before deleting this one"
                                                : "Delete this photo permanently"
                                            }
                                          >
                                            <Trash2 aria-hidden="true" size={16} />
                                            Delete image
                                          </ConfirmButton>
                                        </form>
                                        {isLastPublishedImage ? (
                                          <small className="admin-muted">
                                            Publish another photo or move the collection to draft
                                            before deleting its last published image.
                                          </small>
                                        ) : null}
                                      </li>
                                    );
                                  })}
                                </ul>
                              ) : (
                                <p className="admin-muted">No collection images uploaded yet.</p>
                              )}
                            </div>
                          </section>
                          <section className="admin-panel">{managementControls}</section>
                        </AdminSectionTabs>
                      )}
                    </article>
                  );
                })}
                {!recordId ? (
                  <AdminPagination
                    action="/admin/collections"
                    itemLabel="collections"
                    page={pageNumber}
                    pageSize={PAGE_SIZE}
                    query={params}
                    total={collectionsResult.count ?? 0}
                  />
                ) : null}
              </div>
            ) : (
              <div className="admin-empty-state">
                <h2>{search ? "No matching collections" : "No collections created yet"}</h2>
                <p>
                  {search
                    ? "Change the search term to see more collections."
                    : "Create a collection to group products for shoppers."}
                </p>
              </div>
            )}
          </section>
        </>
      ) : null}
    </>
  );
}
