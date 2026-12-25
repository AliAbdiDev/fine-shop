import { type z } from "zod";

import { type addressSchema } from "./schema";

export type AddressTypeSchema = z.infer<typeof addressSchema>;
