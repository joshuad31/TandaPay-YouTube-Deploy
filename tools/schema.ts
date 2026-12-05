import { readFileSync } from 'node:fs';
import path from 'node:path';

export type Schema = Record<string, any>;

export function validateSchema(value: unknown, schema: Schema, location = '$'): void {
  if (schema.enum && !schema.enum.includes(value)) throw new Error(`${location} must be one of ${schema.enum.join(', ')}`);
  if ('const' in schema && value !== schema.const) throw new Error(`${location} must equal ${JSON.stringify(schema.const)}`);
  switch (schema.type) {
    case 'object': {
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${location} must be an object`);
      const object = value as Record<string, unknown>;
      for (const key of schema.required || []) if (!(key in object)) throw new Error(`${location}.${key} is required`);
      for (const [key, item] of Object.entries(object)) {
        const child = schema.properties?.[key];
        if (!child) { if (schema.additionalProperties === false) throw new Error(`${location}.${key} is not allowed`); continue; }
        validateSchema(item, child, `${location}.${key}`);
      }
      break;
    }
    case 'array':
      if (!Array.isArray(value)) throw new Error(`${location} must be an array`);
      if (schema.minItems !== undefined && value.length < schema.minItems) throw new Error(`${location} needs at least ${schema.minItems} items`);
      if (schema.maxItems !== undefined && value.length > schema.maxItems) throw new Error(`${location} allows at most ${schema.maxItems} items`);
      if (schema.uniqueItems && new Set(value.map(item => JSON.stringify(item))).size !== value.length) throw new Error(`${location} must contain unique items`);
      value.forEach((item, index) => validateSchema(item, schema.items || {}, `${location}[${index}]`));
      break;
    case 'string':
      if (typeof value !== 'string') throw new Error(`${location} must be a string`);
      if (schema.minLength !== undefined && value.length < schema.minLength) throw new Error(`${location} is too short`);
      if (schema.pattern && !new RegExp(schema.pattern).test(value)) throw new Error(`${location} has an invalid format`);
      break;
    case 'integer':
    case 'number':
      if (typeof value !== 'number' || !Number.isFinite(value) || (schema.type === 'integer' && !Number.isInteger(value))) throw new Error(`${location} must be ${schema.type === 'integer' ? 'an integer' : 'a number'}`);
      if (schema.minimum !== undefined && value < schema.minimum) throw new Error(`${location} must be at least ${schema.minimum}`);
      break;
  }
}

export function assertCommunityLimits(value: any, maxMembers: number, maxSubgroups: number): void {
  if (!Array.isArray(value?.initialMembers) || !Array.isArray(value?.initialSubgroups)) throw new Error('initialMembers and initialSubgroups are required');
  if (value.initialMembers.length > maxMembers) throw new Error(`Community full: ${value.initialMembers.length} founders exceeds the contract limit of ${maxMembers}`);
  if (value.initialSubgroups.length > maxSubgroups) throw new Error(`Too many subgroups: ${value.initialSubgroups.length} exceeds the contract limit of ${maxSubgroups}`);
}

export function communitySchema(): Schema {
  return JSON.parse(readFileSync(path.resolve('docs/community-config.schema.json'), 'utf8'));
}
