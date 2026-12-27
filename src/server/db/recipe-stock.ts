import 'server-only'
import { sql } from 'drizzle-orm'

const ACTIVE_RECIPE = sql`FROM product_ingredients AS recipe JOIN products AS ingredient ON ingredient.id = recipe.ingredient_id AND ingredient.deleted_at IS NULL WHERE recipe.product_id = products.id AND recipe.deleted_at IS NULL`

export const availableQtySql = sql<number>`COALESCE((SELECT MIN(ingredient.stock_qty / recipe.qty_required) ${ACTIVE_RECIPE}), products.stock_qty)`

export const hasRecipeSql = sql<boolean>`EXISTS (SELECT 1 ${ACTIVE_RECIPE})`.mapWith(Boolean)
