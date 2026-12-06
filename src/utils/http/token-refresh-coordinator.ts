/**
 * AUDIT LR-11: shared single-flight + pending-queue coordination for token refresh.
 *
 * Bearer mode triggers refresh on local expiry; Cookie mode triggers on 401.
 * Both share the same "only one refresh at a time, queue the rest, drain on
 * success, fail+logout on error" behavior.
 */
import type { PureHttpRequestConfig } from "./types.d";
import type { createPendingQueue } from "./pending-queue";

type PendingQueue = ReturnType<typeof createPendingQueue>;

export function logoutViaUserStore(): void {
  void import("@/store/modules/user").then(mod => {
    mod.useUserStoreHook().logOut();
  });
}

export interface TokenRefreshCoordinatorOptions {
  pendingQueue: PendingQueue;
  refresh: () => Promise<void>;
  onSuccess?: (config: PureHttpRequestConfig) => PureHttpRequestConfig;
  onLogout?: () => void;
}

export function createTokenRefreshCoordinator(
  options: TokenRefreshCoordinatorOptions
) {
  const state = { isRefreshing: false };

  /**
   * Runs at most one refresh. On failure the queue is drained and logout runs,
   * then the error is rethrown so the triggering caller can reject too.
   */
  const refreshOnce = async (): Promise<void> => {
    if (state.isRefreshing) return;
    state.isRefreshing = true;
    try {
      await options.refresh();
      options.pendingQueue.resolveAll(
        options.onSuccess ?? ((config: PureHttpRequestConfig) => config)
      );
    } catch (error) {
      options.pendingQueue.rejectAll(error);
      (options.onLogout ?? logoutViaUserStore)();
      throw error;
    } finally {
      state.isRefreshing = false;
    }
  };

  return { state, refreshOnce };
}
