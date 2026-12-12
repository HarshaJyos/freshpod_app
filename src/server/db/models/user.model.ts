import mongoose, { Schema, Document, Model } from "mongoose";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { getJwtSecret, getJwtRefreshSecret } from "@/lib/env";

export type UserRoleType = "admin" | "dealership" | "customer" | "operator";

export interface IUser extends Document {
  name: string;
  email: string;
  password?: string;
  role: UserRoleType;
  phoneNumber: string;
  location?: string;
  state: string;
  country: string;
  parent?: mongoose.Types.ObjectId | string | null;
  assignedMachines: (mongoose.Types.ObjectId | string)[];
  isFirstLogin: boolean;
  refreshToken?: string | null;
  razorpayKeyId?: string;
  razorpayKeySecret?: string;
  isDeleted?: boolean;
  deletedAt?: Date | null;
  comparePassword(candidatePassword: string): Promise<boolean>;
  generateAccessToken(): string;
  generateRefreshToken(): string;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: ["admin", "dealership", "customer", "operator"],
      required: true,
    },
    phoneNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    location: {
      type: String,
      default: "",
      trim: true,
    },
    state: {
      type: String,
      required: true,
      trim: true,
    },
    country: {
      type: String,
      required: true,
      default: "India",
      trim: true,
    },
    parent: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    assignedMachines: [
      {
        type: Schema.Types.ObjectId,
        ref: "Machine",
      },
    ],
    isFirstLogin: {
      type: Boolean,
      default: true,
    },
    refreshToken: {
      type: String,
      default: null,
    },
    razorpayKeyId: {
      type: String,
      default: "",
    },
    razorpayKeySecret: {
      type: String,
      default: "",
      select: false,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

userSchema.pre("validate", function () {
  if (this.isNew && !this.password && this.phoneNumber) {
    this.password = this.phoneNumber;
  }
});

userSchema.pre("save", async function (this: IUser) {
  if (!this.isModified("password")) return;
  if (this.password && this.password.startsWith("$2b$")) return;

  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password!, salt);
});

userSchema.methods.comparePassword = async function (
  candidatePassword: string
): Promise<boolean> {
  return await bcrypt.compare(candidatePassword, this.password || "");
};

userSchema.methods.generateAccessToken = function (): string {
  return jwt.sign(
    { id: this._id.toString(), email: this.email, role: this.role },
    getJwtSecret(),
    { expiresIn: "15m" }
  );
};

userSchema.methods.generateRefreshToken = function (): string {
  return jwt.sign(
    { id: this._id.toString() },
    getJwtRefreshSecret(),
    { expiresIn: "7d" }
  );
};

const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>("User", userSchema);

export default User;
