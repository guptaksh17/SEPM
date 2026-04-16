import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { Entity, Crop, EntityType } from '@/types/ledger';

export function useEntity(userId: string | undefined, entityId: string | null | undefined) {
  const [entity, setEntity] = useState<Entity | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!entityId) { setLoading(false); return; }
    supabase.from('entities').select('*').eq('id', entityId).single()
      .then(({ data }) => {
        if (data) setEntity(data as unknown as Entity);
        setLoading(false);
      });
  }, [entityId]);

  const createEntity = async (data: {
    entity_type: EntityType;
    name: string;
    license_number?: string;
    location?: string;
    total_acres?: number;
    organic_certified?: boolean;
    gmp_license?: string;
    accreditation?: string;
    details?: Record<string, any>;
  }) => {
    if (!userId) throw new Error('Not authenticated');
    const { data: ent, error } = await supabase.from('entities').insert({
      ...data,
      owner_id: userId,
    } as any).select().single();
    if (error) throw error;
    const entity = ent as unknown as Entity;

    // Link entity to profile
    await supabase.from('profiles').update({ entity_id: entity.id } as any).eq('id', userId);
    setEntity(entity);
    return entity;
  };

  const updateEntity = async (updates: Partial<Entity>) => {
    if (!entity) throw new Error('No entity');
    const { error } = await supabase.from('entities').update(updates as any).eq('id', entity.id);
    if (error) throw error;
    setEntity({ ...entity, ...updates });
  };

  // Crop management
  const getCrops = async (): Promise<Crop[]> => {
    if (!entity) return [];
    const { data, error } = await supabase.from('crops').select('*')
      .eq('entity_id', entity.id).order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []) as unknown as Crop[];
  };

  const addCrop = async (crop: { species: string; planted_date: string; expected_yield: string; notes?: string }) => {
    if (!entity) throw new Error('No entity');
    const { data, error } = await supabase.from('crops').insert({
      ...crop,
      entity_id: entity.id,
    } as any).select().single();
    if (error) throw error;
    return data as unknown as Crop;
  };

  // Get all entities (for regulator)
  const getAllEntities = async (): Promise<Entity[]> => {
    const { data, error } = await supabase.from('entities').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []) as unknown as Entity[];
  };

  return { entity, loading, createEntity, updateEntity, getCrops, addCrop, getAllEntities };
}
