import { clearAllUserDrafts } from './draft-storage'
import { safeStorage } from './safe-storage'

const OWNER_KEY = 'session-owner'

export function claimSessionOwner(
  previousUserId: string | undefined,
  userId: string
): 'keep' | 'reload' {
  if (previousUserId && previousUserId !== userId) {
    safeStorage.remove(OWNER_KEY)
    return 'reload'
  }
  if (safeStorage.get(OWNER_KEY) !== userId) {
    clearAllUserDrafts()
    safeStorage.set(OWNER_KEY, userId)
  }
  return 'keep'
}
