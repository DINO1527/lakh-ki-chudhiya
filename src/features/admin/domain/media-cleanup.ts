type CleanupOperations = Readonly<{
  remove: (paths: string[]) => Promise<boolean>;
  acknowledge: (paths: string[]) => Promise<boolean>;
}>;

/** Metadata is already atomically removed. Retry file cleanup without deleting the record again. */
export async function completeMediaCleanup(
  paths: readonly string[],
  operations: CleanupOperations,
): Promise<boolean> {
  const uniquePaths = [...new Set(paths)];
  if (!uniquePaths.length) return true;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      if ((await operations.remove(uniquePaths)) && (await operations.acknowledge(uniquePaths)))
        return true;
    } catch {
      // Keep the durable cleanup entry when the Storage API or network is unavailable.
    }
  }
  return false;
}
