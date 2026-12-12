import { z } from "zod";

export const UserRoleSchema = z.enum(["admin", "dealership", "customer", "operator"]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const MachineStatusSchema = z.enum(["active", "inactive", "idle", "maintenance", "error"]);

export const LoginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const ChangePasswordSchema = z.object({
  oldPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(6, "New password must be at least 6 characters").max(128),
});

export const UpdateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  phoneNumber: z
    .string()
    .trim()
    .regex(/^[0-9]{10}$/, "Phone number must be 10 digits")
    .optional()
    .or(z.literal("")),
  location: z.string().trim().max(200).optional(),
  razorpayKeyId: z.string().trim().max(100).optional(),
  razorpayKeySecret: z.string().trim().max(200).optional(),
});

export const CreateUserSchema = z.object({
  name: z.string().trim().min(2, "Full name is required").max(100),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  phoneNumber: z
    .string()
    .trim()
    .regex(/^[0-9]{10}$/, "Phone number must be 10 digits"),
  location: z.string().trim().max(200).optional().default(""),
  state: z.string().trim().min(1, "State is required").max(100),
  country: z.string().trim().max(100).optional().default("India"),
  role: UserRoleSchema,
  assignedMachineIds: z.array(z.string().trim()).optional().default([]),
  razorpayKeyId: z.string().trim().max(100).optional().default(""),
  razorpayKeySecret: z.string().trim().max(200).optional().default(""),
});

export const UpdateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  phoneNumber: z.string().trim().regex(/^[0-9]{10}$/, "Phone number must be 10 digits").optional(),
  location: z.string().trim().max(200).optional(),
  state: z.string().trim().max(100).optional(),
  assignedMachineIds: z.array(z.string().trim()).optional(),
  razorpayKeyId: z.string().trim().max(100).optional(),
  razorpayKeySecret: z.string().trim().max(200).optional(),
});

export const CreateDealershipCustomerSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  phoneNumber: z.string().trim().regex(/^[0-9]{10}$/, "Phone number must be 10 digits"),
  location: z.string().trim().min(2, "Location is required").max(200),
  assignedMachineIds: z.array(z.string().trim()).optional().default([]),
});

export const CreateOperatorSchema = z.object({
  name: z.string().trim().min(2, "Operator name is required").max(100),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  phoneNumber: z.string().trim().regex(/^[0-9]{10}$/, "Phone number must be 10 digits"),
  location: z.string().trim().max(200).optional(),
  assignedMachineIds: z.array(z.string().trim()).optional().default([]),
});

export const CreateMachineSchema = z.object({
  machineId: z.string().trim().min(2, "Machine ID is required").max(64),
  qrId: z.string().trim().max(100).optional(),
  location: z.string().trim().min(2, "Location is required").max(200),
  state: z.string().trim().max(100).optional().default(""),
  country: z.string().trim().max(100).optional().default("India"),
  costPerTap: z.coerce.number().min(0, "Cost per tap must be >= 0"),
  machineCost: z.coerce.number().min(0).optional().default(50000),
  status: MachineStatusSchema.optional().default("active"),
  razorpayKeyId: z.string().trim().max(100).optional().default(""),
  razorpayKeySecret: z.string().trim().max(200).optional().default(""),
});

export const UpdateMachineSchema = z.object({
  location: z.string().trim().min(2).max(200).optional(),
  state: z.string().trim().max(100).optional(),
  country: z.string().trim().max(100).optional(),
  costPerTap: z.coerce.number().min(0).optional(),
  machineCost: z.coerce.number().min(0).optional(),
  status: MachineStatusSchema.optional(),
  qrId: z.string().trim().max(100).optional(),
  razorpayKeyId: z.string().trim().max(100).optional(),
  razorpayKeySecret: z.string().trim().max(200).optional(),
});

export const CreateReportSchema = z.object({
  subject: z.string().trim().min(3, "Subject is required").max(200),
  description: z.string().trim().min(5, "Description is required").max(2000),
});

export const SolveReportSchema = z.object({
  notes: z.string().trim().max(2000).optional().default(""),
});

export const UpdateQrValueSchema = z.object({
  qrValue: z.coerce.number().int().min(0).max(6),
});

export const RefillSchema = z.object({
  tapCount: z.coerce.number().int().min(0).optional().default(0),
  containerSize: z.coerce.number().positive().optional().default(5),
  usagePerTap: z.coerce.number().positive().optional().default(0.012),
  notes: z.string().trim().max(500).optional().default(""),
});
