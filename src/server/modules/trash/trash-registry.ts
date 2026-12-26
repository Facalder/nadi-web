import 'server-only'
import type { TrashEntityType } from '@/shared/enums'
import { TRASH_AI_HANDLERS } from './trash-ai-handlers'
import { TRASH_CATALOG_HANDLERS } from './trash-catalog-handlers'
import { TRASH_MENU_HANDLERS } from './trash-menu-handlers'
import { TRASH_OPS_HANDLERS } from './trash-ops-handlers'
import { TRASH_RBAC_HANDLERS } from './trash-rbac-handlers'
import type { TrashEntityHandler } from './trash-shared'

const TRASH_ENTITY_REGISTRY: Record<TrashEntityType, TrashEntityHandler> = {
  ...TRASH_RBAC_HANDLERS,
  ...TRASH_CATALOG_HANDLERS,
  ...TRASH_MENU_HANDLERS,
  ...TRASH_OPS_HANDLERS,
  ...TRASH_AI_HANDLERS
}

export function getTrashEntityHandler(entityType: string): TrashEntityHandler | null {
  if (!(entityType in TRASH_ENTITY_REGISTRY)) {
    return null
  }
  return TRASH_ENTITY_REGISTRY[entityType as TrashEntityType]
}
