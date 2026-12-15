import type { Group } from 'three';
import { PRODUCT_MODELS } from '../config/models';
import type { ProductId } from '../game/catalog/catalog';
import type { ModelSource } from './ModelLibrary';

/**
 * A small 3D product on a vehicle or a shop counter (GDD §10.1, appendix A2): the pack model
 * that the UI picture is also rendered from, so the child recognises it everywhere.
 */
export function createProductMesh(productId: ProductId, models: ModelSource): Group {
  return models.create(PRODUCT_MODELS[productId]);
}
