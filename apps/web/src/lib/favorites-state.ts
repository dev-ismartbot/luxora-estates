export async function optimisticFavoriteChange<T>(options: {
  previous: T[];
  optimistic: T[];
  setItems: (items: T[]) => void;
  commit: () => Promise<void>;
  refresh: () => Promise<void>;
}): Promise<void> {
  options.setItems(options.optimistic);
  try {
    await options.commit();
  } catch (error) {
    options.setItems(options.previous);
    try {
      await options.refresh();
    } catch {
      // Preserve the rollback if the authoritative collection is also unreachable.
    }
    throw error;
  }
  // Keep the committed optimistic value if a subsequent collection refresh fails.
  await options.refresh();
}
