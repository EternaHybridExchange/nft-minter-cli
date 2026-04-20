import { z } from "zod";

export const AttributeSchema = z.object({
  trait_type: z.string().min(1),
  value: z.union([z.string(), z.number()]),
  display_type: z.enum(["number", "boost_number", "boost_percentage", "date"]).optional(),
});

/// ERC-721 metadata schema per https://docs.opensea.io/docs/metadata-standards
export const Erc721MetadataSchema = z.object({
  name: z.string().min(1),
  description: z.string().default(""),
  image: z.string().min(1),
  external_url: z.string().url().optional(),
  animation_url: z.string().url().optional(),
  attributes: z.array(AttributeSchema).default([]),
});

export type Erc721Metadata = z.infer<typeof Erc721MetadataSchema>;
export type Attribute = z.infer<typeof AttributeSchema>;

export const ManifestTokenSchema = z.object({
  file: z.string().min(1),
  name: z.string().min(1),
  description: z.string().default(""),
  attributes: z.array(AttributeSchema).default([]),
  external_url: z.string().url().optional(),
});

export const ManifestSchema = z.object({
  name: z.string().min(1),
  description: z.string().default(""),
  tokens: z.array(ManifestTokenSchema).min(1),
});

export type Manifest = z.infer<typeof ManifestSchema>;
export type ManifestToken = z.infer<typeof ManifestTokenSchema>;
