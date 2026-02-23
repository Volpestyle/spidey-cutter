import { z } from "zod";

export const OverwolfForwardedMessageSchema = z.object({
  t: z.number(),
  source: z.literal("overwolf"),
  kind: z.enum(["event", "info"]),
  name: z.string(),
  data: z.record(z.any()).default({}),
  feature: z.string().optional(),
  info: z.record(z.any()).optional()
});

export type OverwolfForwardedMessage = z.infer<typeof OverwolfForwardedMessageSchema>;

export const ObsRecordStateSchema = z.object({
  t: z.number(),
  source: z.literal("obs"),
  kind: z.literal("record"),
  outputActive: z.boolean(),
  outputState: z.string(),
  outputPath: z.string().nullable().optional()
});

export type ObsRecordState = z.infer<typeof ObsRecordStateSchema>;
